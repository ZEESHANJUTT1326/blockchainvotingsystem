import { Router } from "express";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { supabase, createAuditLog } from "../config/database.js";
import { authenticateAdmin } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { sendVoterCredentials } from "../services/email.js";

const router = Router();

// ==================== VOTER MANAGEMENT ====================

// Get all voters
router.get(
  "/voters",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { page = 1, limit = 20, search, active } = req.query;

    const offset = (page - 1) * limit;

    let query = supabase
      .from("voters")
      .select("id, email, full_name, wallet_address, is_active, force_password_change, created_at, last_login", {
        count: "exact",
      });

    if (search) {
      query = query.or(`email.ilike.%${search}%,full_name.ilike.%${search}%`);
    }

    if (active !== undefined) {
      query = query.eq("is_active", active === "true");
    }

    const { data: voters, error, count } = await query
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new AppError("Failed to fetch voters", 500);
    }

    res.json({
      voters,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        pages: Math.ceil(count / limit),
      },
    });
  })
);

// Get single voter
router.get(
  "/voters/:id",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const { data: voter, error } = await supabase
      .from("voters")
      .select(
        `
        id,
        email,
        full_name,
        wallet_address,
        is_active,
        force_password_change,
        created_at,
        last_login,
        votes (
          id,
          election_id,
          timestamp,
          transaction_hash,
          elections (title)
        )
      `
      )
      .eq("id", id)
      .single();

    if (error || !voter) {
      throw new AppError("Voter not found", 404);
    }

    res.json({ voter });
  })
);

// Create single voter
router.post(
  "/voters",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { email, fullName, sendEmail = true } = req.body;

    if (!email) {
      throw new AppError("Email is required", 400);
    }

    // Check if voter already exists
    const { data: existing } = await supabase.from("voters").select("id").eq("email", email.toLowerCase()).single();

    if (existing) {
      throw new AppError("Voter with this email already exists", 400);
    }

    // Generate random password
    const generatedPassword = generateRandomPassword();
    const passwordHash = await bcrypt.hash(generatedPassword, 10);

    // Create voter
    const { data: voter, error } = await supabase
      .from("voters")
      .insert({
        email: email.toLowerCase(),
        password_hash: passwordHash,
        full_name: fullName || null,
        force_password_change: true,
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      throw new AppError("Failed to create voter", 500);
    }

    await createAuditLog(req.user.id, "admin", "voter_created", "voter", voter.id, { email, fullName }, req);

    // Send email with credentials
    if (sendEmail) {
      try {
        await sendVoterCredentials(email, fullName || "Voter", generatedPassword);
      } catch (emailError) {
        console.error("Failed to send email:", emailError);
        // Continue - voter was created
      }
    }

    res.status(201).json({
      message: "Voter created successfully",
      voter: {
        id: voter.id,
        email: voter.email,
        fullName: voter.full_name,
        generatedPassword: sendEmail ? undefined : generatedPassword, // Only return if email not sent
      },
    });
  })
);

// Add voters in bulk
router.post(
  "/voters/bulk",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { voters: voterList, sendEmails = true } = req.body;

    if (!voterList || !Array.isArray(voterList) || voterList.length === 0) {
      throw new AppError("Voter list is required", 400);
    }

    if (voterList.length > 100) {
      throw new AppError("Maximum 100 voters can be added at once", 400);
    }

    const results = {
      created: [],
      failed: [],
    };

    for (const voterData of voterList) {
      const email = voterData.email?.toLowerCase();

      if (!email) {
        results.failed.push({ data: voterData, reason: "Email is required" });
        continue;
      }

      // Check duplicates
      const { data: existing } = await supabase.from("voters").select("id").eq("email", email).single();

      if (existing) {
        results.failed.push({ data: voterData, reason: "Email already exists" });
        continue;
      }

      try {
        const generatedPassword = generateRandomPassword();
        const passwordHash = await bcrypt.hash(generatedPassword, 10);

        const { data: voter, error } = await supabase
          .from("voters")
          .insert({
            email,
            password_hash: passwordHash,
            full_name: voterData.fullName || voterData.name || null,
            force_password_change: true,
            is_active: true,
          })
          .select()
          .single();

        if (error) throw error;

        results.created.push({
          id: voter.id,
          email: voter.email,
          fullName: voter.full_name,
          password: generatedPassword,
        });

        // Send email
        if (sendEmails) {
          try {
            await sendVoterCredentials(email, voterData.fullName || voterData.name || "Voter", generatedPassword);
          } catch (e) {
            console.error(`Failed to send email to ${email}:`, e);
          }
        }
      } catch (error) {
        results.failed.push({ data: voterData, reason: error.message });
      }
    }

    await createAuditLog(
      req.user.id,
      "admin",
      "voters_bulk_created",
      "voter",
      null,
      { created: results.created.length, failed: results.failed.length },
      req
    );

    res.status(201).json({
      message: `Created ${results.created.length} voters, ${results.failed.length} failed`,
      results: {
        created: results.created.map((v) => ({
          id: v.id,
          email: v.email,
          fullName: v.fullName,
          ...(sendEmails ? {} : { password: v.password }),
        })),
        failed: results.failed,
      },
    });
  })
);

// Upload voters via CSV
router.post(
  "/voters/upload",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { csvData, sendEmails = true } = req.body;

    if (!csvData || typeof csvData !== "string") {
      throw new AppError("CSV data is required", 400);
    }

    // Parse CSV (simple parsing - expects header row)
    const lines = csvData.trim().split("\n");
    if (lines.length < 2) {
      throw new AppError("CSV must have header and at least one data row", 400);
    }

    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
    const emailIdx = headers.findIndex((h) => h === "email");
    const nameIdx = headers.findIndex((h) => h === "name" || h === "fullname" || h === "full_name");

    if (emailIdx === -1) {
      throw new AppError("CSV must have an 'email' column", 400);
    }

    const voters = [];
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(",").map((v) => v.trim());
      voters.push({
        email: values[emailIdx],
        fullName: nameIdx !== -1 ? values[nameIdx] : undefined,
      });
    }

    // Use bulk creation
    req.body = { voters, sendEmails };
    return res.redirect(307, "/api/admin/voters/bulk");
  })
);

// Update voter
router.put(
  "/voters/:id",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { fullName, isActive, resetPassword } = req.body;

    const { data: voter } = await supabase.from("voters").select("*").eq("id", id).single();

    if (!voter) {
      throw new AppError("Voter not found", 404);
    }

    const updateData = {};

    if (fullName !== undefined) updateData.full_name = fullName;
    if (isActive !== undefined) updateData.is_active = isActive;

    let newPassword = null;
    if (resetPassword) {
      newPassword = generateRandomPassword();
      updateData.password_hash = await bcrypt.hash(newPassword, 10);
      updateData.force_password_change = true;
    }

    const { data: updated, error } = await supabase
      .from("voters")
      .update(updateData)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      throw new AppError("Failed to update voter", 500);
    }

    await createAuditLog(
      req.user.id,
      "admin",
      "voter_updated",
      "voter",
      id,
      { updates: updateData, resetPassword: !!resetPassword },
      req
    );

    // Send new password email if reset
    if (resetPassword && newPassword) {
      try {
        await sendVoterCredentials(voter.email, voter.full_name || "Voter", newPassword);
      } catch (e) {
        console.error("Failed to send password reset email:", e);
      }
    }

    res.json({
      message: "Voter updated successfully",
      voter: {
        id: updated.id,
        email: updated.email,
        fullName: updated.full_name,
        isActive: updated.is_active,
        ...(resetPassword ? { newPassword } : {}),
      },
    });
  })
);

// Delete voter
router.delete(
  "/voters/:id",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const { data: voter } = await supabase.from("voters").select("*").eq("id", id).single();

    if (!voter) {
      throw new AppError("Voter not found", 404);
    }

    // Check if voter has voted
    const { data: votes } = await supabase.from("votes").select("id").eq("voter_id", id).limit(1);

    if (votes && votes.length > 0) {
      throw new AppError("Cannot delete voter who has already voted. Deactivate instead.", 400);
    }

    const { error } = await supabase.from("voters").delete().eq("id", id);

    if (error) {
      throw new AppError("Failed to delete voter", 500);
    }

    await createAuditLog(req.user.id, "admin", "voter_deleted", "voter", id, { email: voter.email }, req);

    res.json({ message: "Voter deleted successfully" });
  })
);

// ==================== AUDIT LOGS ====================

// Get audit logs
router.get(
  "/audit-logs",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    const { page = 1, limit = 50, userId, action, entityType } = req.query;

    const offset = (page - 1) * limit;

    let query = supabase.from("audit_logs").select("*", { count: "exact" });

    if (userId) query = query.eq("user_id", userId);
    if (action) query = query.ilike("action", `%${action}%`);
    if (entityType) query = query.eq("entity_type", entityType);

    const { data: logs, error, count } = await query
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new AppError("Failed to fetch audit logs", 500);
    }

    res.json({
      logs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        pages: Math.ceil(count / limit),
      },
    });
  })
);

// ==================== DASHBOARD STATS ====================

// Get dashboard statistics
router.get(
  "/stats",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    // Get counts
    const [{ count: totalElections }, { count: activeElections }, { count: totalVoters }, { count: activeVoters }, { count: totalVotes }] = await Promise.all([
      supabase.from("elections").select("*", { count: "exact", head: true }),
      supabase.from("elections").select("*", { count: "exact", head: true }).eq("status", "active"),
      supabase.from("voters").select("*", { count: "exact", head: true }),
      supabase.from("voters").select("*", { count: "exact", head: true }).eq("is_active", true),
      supabase.from("votes").select("*", { count: "exact", head: true }),
    ]);

    // Get recent elections
    const { data: recentElections } = await supabase
      .from("elections")
      .select("id, title, status, created_at")
      .order("created_at", { ascending: false })
      .limit(5);

    // Get recent votes
    const { data: recentVotes } = await supabase
      .from("votes")
      .select(
        `
        id,
        timestamp,
        election_id,
        elections (title),
        voters (email)
      `
      )
      .order("timestamp", { ascending: false })
      .limit(10);

    res.json({
      stats: {
        totalElections,
        activeElections,
        totalVoters,
        activeVoters,
        totalVotes,
      },
      recentElections,
      recentVotes,
    });
  })
);

// ==================== HELPER ====================

function generateRandomPassword(length = 12) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%";
  let password = "";
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

export default router;

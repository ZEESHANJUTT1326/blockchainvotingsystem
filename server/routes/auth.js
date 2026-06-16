import { Router } from "express";
import bcrypt from "bcryptjs";
import { supabase, createAuditLog } from "../config/database.js";
import { authenticateAdmin, authenticateVoter, requirePasswordChange, generateToken } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";

const router = Router();

// ==================== ADMIN AUTH ====================

// Admin Register
router.post(
  "/admin/register",
  asyncHandler(async (req, res) => {
    const { email, password, name, walletAddress } = req.body;

    if (!email || !password || !name) {
      throw new AppError("Email, password, and name are required", 400);
    }

    // Check if admin already exists
    const { data: existingAdmin } = await supabase
      .from("admins")
      .select("id")
      .eq("email", email.toLowerCase())
      .single();

    if (existingAdmin) {
      throw new AppError("Admin with this email already exists", 400);
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Create admin
    const { data: admin, error } = await supabase
      .from("admins")
      .insert({
        email: email.toLowerCase(),
        password_hash: passwordHash,
        name,
        wallet_address: walletAddress || null,
      })
      .select()
      .single();

    if (error) {
      throw new AppError("Failed to create admin account", 500);
    }

    // Generate token
    const token = generateToken(admin, "admin");

    await createAuditLog(admin.id, "admin", "admin_registered", "admin", admin.id, { email, name }, req);

    // Set cookie
    res.cookie("adminToken", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 24 * 60 * 60 * 1000, // 1 day
      sameSite: "lax",
    });

    res.status(201).json({
      message: "Admin registered successfully",
      token,
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        walletAddress: admin.wallet_address,
      },
    });
  })
);

// Admin Login
router.post(
  "/admin/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
      throw new AppError("Email and password are required", 400);
    }

    // Find admin
    const { data: admin, error } = await supabase
      .from("admins")
      .select("*")
      .eq("email", email.toLowerCase())
      .single();

    if (error || !admin) {
      throw new AppError("Invalid credentials", 401);
    }

    if (!admin.is_active) {
      throw new AppError("Admin account is disabled", 403);
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, admin.password_hash);
    if (!isValidPassword) {
      throw new AppError("Invalid credentials", 401);
    }

    // Generate token
    const token = generateToken(admin, "admin");

    await createAuditLog(admin.id, "admin", "admin_login", "admin", admin.id, { email }, req);

    // Set cookie
    res.cookie("adminToken", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 24 * 60 * 60 * 1000,
      sameSite: "lax",
    });

    res.json({
      message: "Login successful",
      token,
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        walletAddress: admin.wallet_address,
      },
    });
  })
);

// Admin Logout
router.post("/admin/logout", (req, res) => {
  res.clearCookie("adminToken");
  res.json({ message: "Logged out successfully" });
});

// Get current admin
router.get(
  "/admin/me",
  authenticateAdmin,
  asyncHandler(async (req, res) => {
    res.json({
      admin: {
        id: req.user.id,
        email: req.user.email,
        name: req.user.name,
        walletAddress: req.user.wallet_address,
      },
    });
  })
);

// ==================== VOTER AUTH ====================

// Voter Login
router.post(
  "/voter/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
      throw new AppError("Email and password are required", 400);
    }

    // Find voter
    const { data: voter, error } = await supabase
      .from("voters")
      .select("*")
      .eq("email", email.toLowerCase())
      .single();

    if (error || !voter) {
      throw new AppError("Invalid credentials", 401);
    }

    if (!voter.is_active) {
      throw new AppError("Voter account is disabled", 403);
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, voter.password_hash);
    if (!isValidPassword) {
      throw new AppError("Invalid credentials", 401);
    }

    // Update last login
    await supabase
      .from("voters")
      .update({ last_login: new Date().toISOString() })
      .eq("id", voter.id);

    // Generate token
    const token = generateToken(voter, "voter");

    await createAuditLog(voter.id, "voter", "voter_login", "voter", voter.id, { email }, req);

    // Set cookie
    res.cookie("voterToken", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 24 * 60 * 60 * 1000,
      sameSite: "lax",
    });

    res.json({
      message: "Login successful",
      token,
      requirePasswordChange: voter.force_password_change,
      voter: {
        id: voter.id,
        email: voter.email,
        fullName: voter.full_name,
        walletAddress: voter.wallet_address,
        forcePasswordChange: voter.force_password_change,
      },
    };
  })
);

// Voter Logout
router.post("/voter/logout", (req, res) => {
  res.clearCookie("voterToken");
  res.json({ message: "Logged out successfully" });
});

// Change Password (for first-time voters)
router.post(
  "/voter/change-password",
  authenticateVoter,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      throw new AppError("Current password and new password are required", 400);
    }

    if (newPassword.length < 8) {
      throw new AppError("New password must be at least 8 characters", 400);
    }

    // Verify current password
    const isValidPassword = await bcrypt.compare(currentPassword, req.user.password_hash);
    if (!isValidPassword) {
      throw new AppError("Current password is incorrect", 401);
    }

    // Hash new password
    const newPasswordHash = await bcrypt.hash(newPassword, 10);

    // Update voter
    const { error } = await supabase
      .from("voters")
      .update({
        password_hash: newPasswordHash,
        force_password_change: false,
        updated_at: new Date().toISOString(),
      })
      .eq("id", req.user.id);

    if (error) {
      throw new AppError("Failed to update password", 500);
    }

    await createAuditLog(req.user.id, "voter", "password_changed", "voter", req.user.id, {}, req);

    // Generate new token
    const { data: updatedVoter } = await supabase
      .from("voters")
      .select("*")
      .eq("id", req.user.id)
      .single();

    const token = generateToken(updatedVoter, "voter");

    res.cookie("voterToken", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 24 * 60 * 60 * 1000,
      sameSite: "lax",
    });

    res.json({
      message: "Password changed successfully",
      token,
    });
  })
);

// Get current voter
router.get(
  "/voter/me",
  authenticateVoter,
  requirePasswordChange,
  asyncHandler(async (req, res) => {
    res.json({
      voter: {
        id: req.user.id,
        email: req.user.email,
        fullName: req.user.full_name,
        walletAddress: req.user.wallet_address,
        forcePasswordChange: req.user.force_password_change,
      },
    });
  })
);

// Link wallet address to voter profile
router.post(
  "/voter/link-wallet",
  authenticateVoter,
  requirePasswordChange,
  asyncHandler(async (req, res) => {
    const { walletAddress } = req.body;

    if (!walletAddress) {
      throw new AppError("Wallet address is required", 400);
    }

    // Validate wallet address format
    if (!/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
      throw new AppError("Invalid wallet address format", 400);
    }

    // Update voter with wallet address
    const { error } = await supabase
      .from("voters")
      .update({
        wallet_address: walletAddress.toLowerCase(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", req.user.id);

    if (error) {
      throw new AppError("Failed to link wallet address", 500);
    }

    await createAuditLog(
      req.user.id,
      "voter",
      "wallet_linked",
      "voter",
      req.user.id,
      { walletAddress: walletAddress.toLowerCase() },
      req
    );

    res.json({
      message: "Wallet address linked successfully",
      walletAddress: walletAddress.toLowerCase(),
    });
  })
);

export default router;

import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

import bcrypt from "npm:bcryptjs";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const supabaseHeaders = {
  "Content-Type": "application/json",
  apikey: SUPABASE_SERVICE_KEY,
  Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
};

function generatePassword(length = 12): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%";
  let password = "";
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { action } = body;

    switch (action) {
      case "create-voter": {
        const { email, fullName } = body;
        if (!email) return jsonError("Email is required", 400);

        const password = generatePassword();
        const hash = bcrypt.hashSync(password, 10);

        const res = await fetch(`${SUPABASE_URL}/rest/v1/voters`, {
          method: "POST",
          headers: { ...supabaseHeaders, Prefer: "return=representation" },
          body: JSON.stringify({
            email: email.toLowerCase(),
            password_hash: hash,
            full_name: fullName || null,
            force_password_change: true,
            is_active: true,
          }),
        });

        if (!res.ok) {
          const err = await res.json();
          if (err.code === "23505") return jsonError("Voter with this email already exists", 400);
          return jsonError("Failed to create voter: " + (err.message || "Unknown error"), 500);
        }

        const voter = await res.json();
        const created = Array.isArray(voter) ? voter[0] : voter;

        return jsonResponse({
          message: "Voter created successfully",
          voter: { id: created.id, email: created.email, fullName: created.full_name },
          generatedPassword: password,
        });
      }

      case "create-voters-bulk": {
        const { voters: voterList } = body;
        if (!Array.isArray(voterList) || voterList.length === 0) return jsonError("Voter list required", 400);
        if (voterList.length > 100) return jsonError("Max 100 voters at once", 400);

        const results = { created: [] as any[], failed: [] as any[] };

        for (const v of voterList) {
          const email = v.email?.toLowerCase();
          if (!email) { results.failed.push({ data: v, reason: "Email is required" }); continue; }

          try {
            const password = generatePassword();
            const hash = bcrypt.hashSync(password, 10);

            const res = await fetch(`${SUPABASE_URL}/rest/v1/voters`, {
              method: "POST",
              headers: { ...supabaseHeaders, Prefer: "return=representation" },
              body: JSON.stringify({
                email,
                password_hash: hash,
                full_name: v.fullName || v.name || null,
                force_password_change: true,
                is_active: true,
              }),
            });

            if (!res.ok) {
              const err = await res.json();
              results.failed.push({ data: v, reason: err.code === "23505" ? "Email already exists" : (err.message || "Error") });
              continue;
            }

            const voter = await res.json();
            const created = Array.isArray(voter) ? voter[0] : voter;
            results.created.push({ id: created.id, email: created.email, fullName: created.full_name, password });
          } catch (e: any) {
            results.failed.push({ data: v, reason: e.message || "Unknown error" });
          }
        }

        return jsonResponse({
          message: `Created ${results.created.length} voters, ${results.failed.length} failed`,
          results,
        });
      }

      case "update-voter": {
        const { voterId, fullName, isActive, resetPassword } = body;
        if (!voterId) return jsonError("Voter ID required", 400);

        const updateData: any = { updated_at: new Date().toISOString() };
        if (fullName !== undefined) updateData.full_name = fullName;
        if (isActive !== undefined) updateData.is_active = isActive;

        let newPassword: string | null = null;
        if (resetPassword) {
          newPassword = generatePassword();
          updateData.password_hash = bcrypt.hashSync(newPassword, 10);
          updateData.force_password_change = true;
        }

        await fetch(`${SUPABASE_URL}/rest/v1/voters?id=eq.${voterId}`, {
          method: "PATCH",
          headers: supabaseHeaders,
          body: JSON.stringify(updateData),
        });

        return jsonResponse({
          message: "Voter updated successfully",
          ...(newPassword ? { newPassword } : {}),
        });
      }

      case "delete-voter": {
        const { voterId } = body;
        if (!voterId) return jsonError("Voter ID required", 400);

        const checkRes = await fetch(`${SUPABASE_URL}/rest/v1/votes?voter_id=eq.${voterId}&select=id&limit=1`, {
          headers: supabaseHeaders,
        });
        const votes = await checkRes.json();
        if (votes && votes.length > 0) return jsonError("Cannot delete voter who has voted. Deactivate instead.", 400);

        await fetch(`${SUPABASE_URL}/rest/v1/voters?id=eq.${voterId}`, {
          method: "DELETE",
          headers: supabaseHeaders,
        });

        return jsonResponse({ message: "Voter deleted successfully" });
      }

      default:
        return jsonError("Invalid action", 400);
    }
  } catch (error) {
    console.error("Voter-admin function error:", error);
    return jsonError("Internal server error", 500);
  }
});

function jsonResponse(data: object) {
  return new Response(JSON.stringify(data), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

import bcrypt from "npm:bcryptjs";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface AuthRequest {
  action: "admin-login" | "admin-register" | "voter-login" | "voter-change-password" | "link-wallet";
  email?: string;
  password?: string;
  currentPassword?: string;
  newPassword?: string;
  name?: string;
  walletAddress?: string;
  userId?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body: AuthRequest = await req.json();
    const { action } = body;

    const supabaseHeaders = {
      "Content-Type": "application/json",
      apikey: SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
    };

    switch (action) {
      case "admin-login": {
        const { email, password } = body;
        if (!email || !password) {
          return jsonError("Email and password are required", 400);
        }

        const res = await fetch(`${SUPABASE_URL}/rest/v1/admins?email=eq.${email.toLowerCase()}&is_active=eq.true&select=*`, {
          headers: supabaseHeaders,
        });
        const admins = await res.json();

        if (!admins || admins.length === 0) {
          return jsonError("Invalid credentials", 401);
        }

        const admin = admins[0];
        const isValid = bcrypt.compareSync(password, admin.password_hash);
        if (!isValid) {
          return jsonError("Invalid credentials", 401);
        }

        return jsonResponse({
          admin: {
            id: admin.id,
            email: admin.email,
            name: admin.name,
            walletAddress: admin.wallet_address,
          },
        });
      }

      case "admin-register": {
        const { email, password, name } = body;
        if (!email || !password || !name) {
          return jsonError("Email, password, and name are required", 400);
        }

        // Check if exists
        const checkRes = await fetch(`${SUPABASE_URL}/rest/v1/admins?email=eq.${email.toLowerCase()}&select=id`, {
          headers: supabaseHeaders,
        });
        const existing = await checkRes.json();
        if (existing && existing.length > 0) {
          return jsonError("Admin with this email already exists", 400);
        }

        const passwordHash = bcrypt.hashSync(password, 10);

        const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/admins`, {
          method: "POST",
          headers: { ...supabaseHeaders, Prefer: "return=representation" },
          body: JSON.stringify({
            email: email.toLowerCase(),
            password_hash: passwordHash,
            name,
            is_active: true,
          }),
        });

        const admin = await insertRes.json();
        if (!admin || admin.length === 0) {
          return jsonError("Failed to create admin account", 500);
        }

        const created = Array.isArray(admin) ? admin[0] : admin;

        return jsonResponse({
          admin: {
            id: created.id,
            email: created.email,
            name: created.name,
            walletAddress: created.wallet_address,
          },
        });
      }

      case "voter-login": {
        const { email, password } = body;
        if (!email || !password) {
          return jsonError("Email and password are required", 400);
        }

        const res = await fetch(`${SUPABASE_URL}/rest/v1/voters?email=eq.${email.toLowerCase()}&is_active=eq.true&select=*`, {
          headers: supabaseHeaders,
        });
        const voters = await res.json();

        if (!voters || voters.length === 0) {
          return jsonError("Invalid credentials", 401);
        }

        const voter = voters[0];
        const isValid = bcrypt.compareSync(password, voter.password_hash);
        if (!isValid) {
          return jsonError("Invalid credentials", 401);
        }

        // Update last login
        await fetch(`${SUPABASE_URL}/rest/v1/voters?id=eq.${voter.id}`, {
          method: "PATCH",
          headers: supabaseHeaders,
          body: JSON.stringify({ last_login: new Date().toISOString() }),
        });

        return jsonResponse({
          voter: {
            id: voter.id,
            email: voter.email,
            fullName: voter.full_name,
            walletAddress: voter.wallet_address,
            forcePasswordChange: voter.force_password_change,
          },
          requirePasswordChange: voter.force_password_change,
        });
      }

      case "voter-change-password": {
        const { userId, currentPassword, newPassword } = body;
        if (!userId || !currentPassword || !newPassword) {
          return jsonError("All fields are required", 400);
        }

        if (newPassword.length < 8) {
          return jsonError("New password must be at least 8 characters", 400);
        }

        const res = await fetch(`${SUPABASE_URL}/rest/v1/voters?id=eq.${userId}&select=password_hash`, {
          headers: supabaseHeaders,
        });
        const voters = await res.json();

        if (!voters || voters.length === 0) {
          return jsonError("Voter not found", 404);
        }

        const isValid = bcrypt.compareSync(currentPassword, voters[0].password_hash);
        if (!isValid) {
          return jsonError("Current password is incorrect", 401);
        }

        const newHash = bcrypt.hashSync(newPassword, 10);
        await fetch(`${SUPABASE_URL}/rest/v1/voters?id=eq.${userId}`, {
          method: "PATCH",
          headers: supabaseHeaders,
          body: JSON.stringify({
            password_hash: newHash,
            force_password_change: false,
            updated_at: new Date().toISOString(),
          }),
        });

        return jsonResponse({ message: "Password changed successfully" });
      }

      case "link-wallet": {
        const { userId, walletAddress } = body;
        if (!userId || !walletAddress) {
          return jsonError("User ID and wallet address are required", 400);
        }

        await fetch(`${SUPABASE_URL}/rest/v1/voters?id=eq.${userId}`, {
          method: "PATCH",
          headers: supabaseHeaders,
          body: JSON.stringify({
            wallet_address: walletAddress.toLowerCase(),
            updated_at: new Date().toISOString(),
          }),
        });

        return jsonResponse({ message: "Wallet address linked successfully", walletAddress: walletAddress.toLowerCase() });
      }

      default:
        return jsonError("Invalid action", 400);
    }
  } catch (error) {
    console.error("Auth function error:", error);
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

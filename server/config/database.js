import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials in environment variables");
}

// Admin client with service role key for full database access
export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

// Helper to generate a UUID
export function generateId() {
  return crypto.randomUUID();
}

// Audit log helper
export async function createAuditLog(userId, userType, action, entityType, entityId, details, req) {
  try {
    await supabase.from("audit_logs").insert({
      user_id: userId,
      user_type: userType,
      action,
      entity_type: entityType,
      entity_id: entityId,
      details,
      ip_address: req?.ip,
      user_agent: req?.headers["user-agent"],
    });
  } catch (error) {
    console.error("Failed to create audit log:", error);
  }
}

export default supabase;

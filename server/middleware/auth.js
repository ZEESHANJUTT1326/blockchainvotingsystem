import jwt from "jsonwebtoken";
import { supabase } from "../config/database.js";

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key";

// Admin authentication middleware
export async function authenticateAdmin(req, res, next) {
  try {
    const token = req.cookies?.adminToken || req.headers?.authorization?.replace("Bearer ", "");

    if (!token) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    if (decoded.type !== "admin") {
      return res.status(403).json({ error: "Admin access required" });
    }

    // Verify admin exists and is active
    const { data: admin, error } = await supabase
      .from("admins")
      .select("*")
      .eq("id", decoded.id)
      .eq("is_active", true)
      .single();

    if (error || !admin) {
      return res.status(401).json({ error: "Admin not found or inactive" });
    }

    req.user = admin;
    req.userType = "admin";
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Token expired" });
    }
    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({ error: "Invalid token" });
    }
    return res.status(500).json({ error: "Authentication error" });
  }
}

// Voter authentication middleware
export async function authenticateVoter(req, res, next) {
  try {
    const token = req.cookies?.voterToken || req.headers?.authorization?.replace("Bearer ", "");

    if (!token) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    if (decoded.type !== "voter") {
      return res.status(403).json({ error: "Voter access required" });
    }

    // Verify voter exists and is active
    const { data: voter, error } = await supabase
      .from("voters")
      .select("*")
      .eq("id", decoded.id)
      .eq("is_active", true)
      .single();

    if (error || !voter) {
      return res.status(401).json({ error: "Voter not found or inactive" });
    }

    req.user = voter;
    req.userType = "voter";
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Token expired" });
    }
    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({ error: "Invalid token" });
    }
    return res.status(500).json({ error: "Authentication error" });
  }
}

// Optional authentication (doesn't require, but sets user if present)
export async function optionalAuth(req, res, next) {
  try {
    const token =
      req.cookies?.adminToken ||
      req.cookies?.voterToken ||
      req.headers?.authorization?.replace("Bearer ", "");

    if (!token) {
      return next();
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const table = decoded.type === "admin" ? "admins" : "voters";

    const { data: user } = await supabase
      .from(table)
      .select("*")
      .eq("id", decoded.id)
      .single();

    if (user) {
      req.user = user;
      req.userType = decoded.type;
    }
    next();
  } catch {
    next();
  }
}

// Check if voter needs to change password
export function requirePasswordChange(req, res, next) {
  if (req.user.force_password_change) {
    return res.status(403).json({
      error: "Password change required",
      requirePasswordChange: true,
    });
  }
  next();
}

// Generate JWT token
export function generateToken(user, type) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      type,
    },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
  );
}

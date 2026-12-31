import { allowRequest } from '../_lib/request-limit.js';
import { adminExists, findAdmin, getValidSession, setSession, clearSession, sameOrigin, verifyPassword, checkLoginRateLimit, recordLoginFailure, clearLoginFailures } from "../_lib/auth.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (process.env.VERCEL_ENV === "preview") return res.status(403).json({ success: false, message: "Administration is disabled on review deployments" });
  try {
    if (req.method === "GET") {
      const session = await getValidSession(req);
      if (session) return res.status(200).json({ success: true, authenticated: true, setupRequired: false, admin: { username: session.username } });
      const setupRequired = !(await adminExists());
      return res.status(200).json({ success: true, authenticated: false, setupRequired });
    }
    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return res.status(405).json({ success: false, message: "Method not allowed" });
    }
    if (!sameOrigin(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    if (req.body?.logout === true) {
      clearSession(res);
      return res.status(200).json({ success: true, authenticated: false });
    }
    if (!(await adminExists())) return res.status(503).json({ success: false, message: "Admin account is not configured" });
    const username = String(req.body?.username || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!username || !password || username.length > 254 || password.length > 1024) return res.status(401).json({ success: false, message: "Invalid credentials" });
    if (!(await allowRequest(req, "admin-login", 30, 15 * 60 * 1000))) { res.setHeader("Retry-After", "900"); return res.status(429).json({ success: false, message: "Too many login attempts. Please try again later." }); }
    const limit = await checkLoginRateLimit(req, username);
    if (!limit.allowed) {
      res.setHeader("Retry-After", String(limit.retryAfterSeconds || 1800));
      return res.status(429).json({ success: false, message: "Too many login attempts. Please try again later." });
    }
    const admin = await findAdmin(username);
    if (!admin || !verifyPassword(password, admin.passwordHash)) {
      await recordLoginFailure(req, username);
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }
    await clearLoginFailures(req, username);
    setSession(res, admin);
    return res.status(200).json({ success: true, authenticated: true, admin: { username: admin.username } });
  } catch (error) {
    console.error("Admin authentication failed", error);
    return res.status(503).json({ success: false, message: "Authentication service unavailable" });
  }
}

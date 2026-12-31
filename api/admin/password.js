import { allowRequest } from '../_lib/request-limit.js';
import { adminExists, findAdmin, getValidSession, clearSession, sameOrigin, verifyPassword, hashPassword } from "../_lib/auth.js";
import { getDb } from "../_lib/mongodb.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }
  if (!sameOrigin(req)) return res.status(403).json({ success: false, message: "Forbidden" });
  try {
    if (!(await adminExists())) return res.status(503).json({ success: false, message: "Admin account is not configured" });
    const session = await getValidSession(req);
    if (!session) return res.status(401).json({ success: false, message: "Authentication required" });

    const currentPassword = String(req.body?.currentPassword || "");
    const newPassword = String(req.body?.newPassword || "");
    const confirmPassword = String(req.body?.confirmPassword || "");
    if (!currentPassword || !newPassword || currentPassword.length > 1024 || newPassword.length > 1024 || confirmPassword.length > 1024) return res.status(400).json({ success: false, message: "Current and new passwords are required" });
    if (newPassword.length < 12) return res.status(400).json({ success: false, message: "New password must be at least 12 characters" });
    if (newPassword !== confirmPassword) return res.status(400).json({ success: false, message: "New passwords do not match" });
    if (newPassword === currentPassword) return res.status(400).json({ success: false, message: "New password must be different from the current password" });

    if (!(await allowRequest(req, "admin-password", 10, 15 * 60 * 1000))) { res.setHeader("Retry-After", "900"); return res.status(429).json({ success: false, message: "Too many attempts. Please try again later." }); }
    const admin = await findAdmin(session.username);
    if (!admin || !verifyPassword(currentPassword, admin.passwordHash)) return res.status(401).json({ success: false, message: "Current password is incorrect" });

    const db = await getDb();
    await db.collection("admins").updateOne(
      { _id: admin._id },
      { $set: { passwordHash: hashPassword(newPassword), updatedAt: new Date() }, $inc: { sessionVersion: 1 } },
    );
    clearSession(res);
    return res.status(200).json({ success: true, authenticated: false, message: "Password changed. Please sign in again." });
  } catch (error) {
    console.error("Admin password change failed", error);
    return res.status(503).json({ success: false, message: "Password change unavailable" });
  }
}

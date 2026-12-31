import crypto from "node:crypto";
import { getDb } from "./mongodb.js";

const COOKIE_NAME = "layali_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 8;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;
const LOGIN_LOCKOUT_MS = 30 * 60 * 1000;
const RATE_LIMIT_RECORD_TTL_SECONDS = 24 * 60 * 60;
const SCRYPT = { N: 16384, r: 8, p: 1, keyLength: 64 };
let authIndexesPromise;

function base64url(value) { return Buffer.from(value).toString("base64url"); }
function fromBase64url(value) { return Buffer.from(value, "base64url"); }
function getSessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("ADMIN_SESSION_SECRET is not configured securely");
  return secret;
}
export function hashPassword(password) {
  if (typeof password !== "string" || password.length < 12) throw new Error("Password must be at least 12 characters");
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, SCRYPT.keyLength, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: 32 * 1024 * 1024 });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}
export function verifyPassword(password, stored) {
  try {
    const [algorithm, n, r, p, saltValue, hashValue] = String(stored).split("$");
    if (algorithm !== "scrypt" || Number(n) !== SCRYPT.N || Number(r) !== SCRYPT.r || Number(p) !== SCRYPT.p || typeof password !== "string" || password.length > 1024) return false;
    const salt = Buffer.from(saltValue, "base64url");
    const expected = Buffer.from(hashValue, "base64url");
    if (salt.length !== 16 || expected.length !== SCRYPT.keyLength) return false;
    const actual = crypto.scryptSync(password, salt, expected.length, { N: Number(n), r: Number(r), p: Number(p), maxmem: 32 * 1024 * 1024 });
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch { return false; }
}
function sign(payload) {
  const body = base64url(JSON.stringify(payload));
  const signature = crypto.createHmac("sha256", getSessionSecret()).update(body).digest("base64url");
  return `${body}.${signature}`;
}
function verify(token) {
  try {
    const [body, signature] = String(token).split(".");
    if (!body || !signature || String(token).split(".").length !== 2 || String(token).length > 4096) return null;
    const expected = crypto.createHmac("sha256", getSessionSecret()).update(body).digest("base64url");
    const a = Buffer.from(signature); const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(fromBase64url(body).toString("utf8"));
    if (!payload?.sub || !payload?.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch { return null; }
}
function parseCookies(req) {
  const header = req.headers?.cookie || "";
  const cookies = Object.create(null);
  for (const part of header.split(";").filter(Boolean)) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    const name = part.slice(0, index).trim();
    try {
      cookies[name] = decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      // Ignore malformed cookie values rather than letting them crash auth.
    }
  }
  return cookies;
}
function getClientKey(req, username = "") {
  const forwarded = String(req.headers?.["x-forwarded-for"] || "").split(",")[0].trim();
  const ip = forwarded || String(req.socket?.remoteAddress || "unknown");
  return crypto.createHash("sha256").update(`${ip}|${String(username).trim().toLowerCase()}`).digest("hex");
}
async function ensureAuthIndexes() {
  if (!authIndexesPromise) {
    const db = await getDb();
    authIndexesPromise = Promise.all([
      db.collection("admins").createIndex({ username: 1 }, { unique: true, name: "username_unique" }),
      db.collection("auth_rate_limits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "expires_at_ttl" }),
    ]);
  }
  await authIndexesPromise;
}
function withRateLimitExpiry(record, now) {
  return { ...record, expiresAt: new Date(now.getTime() + RATE_LIMIT_RECORD_TTL_SECONDS * 1000) };
}
export async function checkLoginRateLimit(req, username = "") {
  await ensureAuthIndexes();
  const db = await getDb();
  const key = getClientKey(req, username);
  const now = new Date();
  const record = await db.collection("auth_rate_limits").findOne({ _id: key });
  if (!record) return { allowed: true };
  if (record.lockedUntil && record.lockedUntil > now) return { allowed: false, retryAfterSeconds: Math.ceil((record.lockedUntil.getTime() - now.getTime()) / 1000) };
  if (!record.windowStartedAt || now.getTime() - record.windowStartedAt.getTime() >= LOGIN_WINDOW_MS) return { allowed: true };
  if ((record.failures || 0) >= LOGIN_MAX_FAILURES) {
    const lockedUntil = new Date(now.getTime() + LOGIN_LOCKOUT_MS);
    await db.collection("auth_rate_limits").updateOne({ _id: key }, { $set: withRateLimitExpiry({ lockedUntil }, now) });
    return { allowed: false, retryAfterSeconds: Math.ceil(LOGIN_LOCKOUT_MS / 1000) };
  }
  return { allowed: true };
}
export async function recordLoginFailure(req, username = "") {
  await ensureAuthIndexes();
  const db = await getDb();
  const key = getClientKey(req, username);
  const now = new Date();
  const existing = await db.collection("auth_rate_limits").findOne({ _id: key });
  if (!existing || !existing.windowStartedAt || now.getTime() - existing.windowStartedAt.getTime() >= LOGIN_WINDOW_MS) {
    await db.collection("auth_rate_limits").replaceOne({ _id: key }, withRateLimitExpiry({ _id: key, failures: 1, windowStartedAt: now, lockedUntil: null }, now), { upsert: true });
    return;
  }
  const failures = (existing.failures || 0) + 1;
  const set = withRateLimitExpiry({ failures }, now);
  if (failures >= LOGIN_MAX_FAILURES) set.lockedUntil = new Date(now.getTime() + LOGIN_LOCKOUT_MS);
  await db.collection("auth_rate_limits").updateOne({ _id: key }, { $set: set });
}
export async function clearLoginFailures(req, username = "") {
  await ensureAuthIndexes();
  const db = await getDb();
  await db.collection("auth_rate_limits").deleteOne({ _id: getClientKey(req, username) });
}
export function getSession(req) {
  const token = parseCookies(req)[COOKIE_NAME];
  return token ? verify(token) : null;
}
export function isSessionVersionCurrent(session, admin) {
  if (!session || !admin || String(admin._id) !== String(session.sub)) return false;
  const currentVersion = Number.isInteger(admin.sessionVersion) ? admin.sessionVersion : 0;
  const tokenVersion = Number.isInteger(session.sessionVersion) ? session.sessionVersion : 0;
  return currentVersion === tokenVersion;
}
export async function getValidSession(req, lookupAdmin = findAdmin) {
  const session = getSession(req);
  if (!session) return null;
  const admin = await lookupAdmin(session.username);
  return isSessionVersionCurrent(session, admin) ? session : null;
}
export function setSession(res, admin) {
  const now = Math.floor(Date.now() / 1000);
  const sessionVersion = Number.isInteger(admin.sessionVersion) ? admin.sessionVersion : 0;
  const token = sign({ sub: String(admin._id), username: admin.username, sessionVersion, iat: now, exp: now + SESSION_TTL_SECONDS });
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}; ${process.env.NODE_ENV === "production" ? "Secure; " : ""}`);
}
export function clearSession(res) {
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; ${process.env.NODE_ENV === "production" ? "Secure; " : ""}`);
}
export async function requireAdmin(req, res) {
  res.setHeader?.("Cache-Control", "no-store, max-age=0");
  if (process.env.VERCEL_ENV === "preview") { res.status(403).json({ success: false, message: "Administration is disabled on review deployments" }); return null; }
  let session;
  try {
    session = await getValidSession(req);
  } catch (error) {
    console.error("Admin session validation failed", error);
    res.status(503).json({ success: false, message: "Authentication service unavailable" });
    return null;
  }
  if (!session) { res.status(401).json({ success: false, message: "Authentication required" }); return null; }
  return session;
}
export function sameOrigin(req) {
  const method = String(req.method || "GET").toUpperCase();
  if (process.env.VERCEL_ENV === "preview" && !["GET", "HEAD", "OPTIONS"].includes(method)) return false;
  const origin = req.headers?.origin;
  // Browser state-changing requests must carry an Origin header. SameSite cookies
  // are defence in depth, not a substitute for validating write origins.
  if (!origin) return ["GET", "HEAD", "OPTIONS"].includes(method);
  const host = req.headers?.host;
  const forwardedProtocol = String(req.headers?.["x-forwarded-proto"] || "").split(",")[0].trim();
  // Vercel production requests are HTTPS. Do not let a client-influenced
  // forwarded-protocol header weaken the expected origin scheme in production.
  const protocol = process.env.NODE_ENV === "production" ? "https" : (forwardedProtocol || "http");
  return Boolean(host) && origin === `${protocol}://${host}`;
}
export async function adminExists() {
  await ensureAuthIndexes();
  const db = await getDb();
  return (await db.collection("admins").countDocuments({}, { limit: 1 })) > 0;
}
export async function findAdmin(username) {
  await ensureAuthIndexes();
  const db = await getDb();
  return db.collection("admins").findOne({ username: String(username).trim().toLowerCase() });
}

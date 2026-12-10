// Admin login for the upload page. There is no user database: one shared admin password,
// set in Vercel → Settings → Environment Variables → ADMIN_PASSWORD (at least 12 characters).
import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_HOURS = 12;

function secret() {
  const pw = process.env.ADMIN_PASSWORD || "";
  if (pw.length < 12) return null; // admin area stays locked until a proper password is configured
  return process.env.SESSION_SECRET || `redline-admin:${pw}`; // changing the password logs everyone out
}

const sign = (data, key) => createHmac("sha256", key).update(data).digest("base64url");

function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

export function adminConfigured() {
  return secret() !== null;
}

/** Returns a signed session token, or null if the password is wrong. */
export async function login(password) {
  const key = secret();
  if (!key || !safeEqual(password, process.env.ADMIN_PASSWORD)) {
    await new Promise((r) => setTimeout(r, 800)); // slows down password guessing
    return null;
  }
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + TOKEN_HOURS * 3600_000 })).toString("base64url");
  return `${payload}.${sign(payload, key)}`;
}

export function verifyToken(token) {
  const key = secret();
  if (!key || typeof token !== "string") return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !safeEqual(sig, sign(payload, key))) return false;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString()).exp > Date.now();
  } catch {
    return false;
  }
}

export function bearer(req) {
  const h = req.headers.authorization || "";
  return h.startsWith("Bearer ") ? h.slice(7) : "";
}

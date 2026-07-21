import { createHmac, scryptSync, timingSafeEqual } from "crypto";

const SALT = process.env.ADMIN_AUTH_SALT || "spin-admin-salt-v1";
const USERNAME = process.env.ADMIN_USERNAME || "hatice";
const PASSWORD_HASH_HEX =
  process.env.ADMIN_PASSWORD_HASH ||
  "1dec7711794407521e018aa2685451001b9e7d0260f930cf00b8466fadd67df088aa920c93f088f5503cd91aefaf7b8dc7ef3993f16399fe2d14a8d901f5e863";

const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || "spin-admin-session-secret-v1";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export const ADMIN_SESSION_COOKIE = "admin_session";

function hashPassword(password: string): Buffer {
  return scryptSync(password, SALT, 64);
}

function signPayload(payload: string): string {
  return createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  if (username.trim().toLowerCase() !== USERNAME.toLowerCase()) return false;
  try {
    const hash = hashPassword(password);
    const expected = Buffer.from(PASSWORD_HASH_HEX, "hex");
    return timingSafeEqual(hash, expected);
  } catch {
    return false;
  }
}

/** İmzalı oturum token — bellekte tutulmaz, middleware/API/socket hepsinde çalışır */
export function createAdminSession(username: string): string {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ u: username, exp })).toString("base64url");
  return `${payload}.${signPayload(payload)}`;
}

export function verifyAdminSession(token: string | undefined | null): boolean {
  if (!token || !token.includes(".")) return false;
  const dot = token.lastIndexOf(".");
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!payload || !sig) return false;

  const expected = signPayload(payload);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  } catch {
    return false;
  }

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      u?: string;
      exp?: number;
    };
    return typeof data.exp === "number" && data.exp > Date.now() && !!data.u;
  } catch {
    return false;
  }
}

export function revokeAdminSession(_token: string): void {
  // Stateless token — client cookie silinince yeterli
}

export function parseCookieHeader(header: string | undefined): Record<string, string> {
  if (!header) return {};
  return Object.fromEntries(
    header.split(";").map((part) => {
      const [key, ...rest] = part.trim().split("=");
      return [key, decodeURIComponent(rest.join("="))];
    })
  );
}

export function getAdminSessionFromCookie(header: string | undefined): string | null {
  const cookies = parseCookieHeader(header);
  return cookies[ADMIN_SESSION_COOKIE] ?? null;
}

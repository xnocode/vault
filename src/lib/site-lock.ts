/**
 * Site-wide maintenance lock switch.
 *
 * Set SITE_LOCKED to `false` and push to reopen the site to everyone
 * without a password.
 */
export const SITE_LOCKED = false;

/**
 * Automatic unlock timestamp (Bangladesh Standard Time +06:00).
 * Once Date.now() reaches this instant, the site opens automatically
 * for everyone without needing another deploy.
 */
export const SITE_UNLOCK_AT = "2027-01-01T00:00:00+06:00";
export const SITE_UNLOCK_AT_MS = new Date(SITE_UNLOCK_AT).getTime();

export function isSiteCurrentlyLocked(): boolean {
  if (!SITE_LOCKED) return false;
  if (Number.isFinite(SITE_UNLOCK_AT_MS) && Date.now() >= SITE_UNLOCK_AT_MS) {
    return false;
  }
  return true;
}

export const SITE_LOCK_COOKIE = "vault_unlock";
export const SITE_LOCK_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function getSecret(): string {
  return (
    process.env.SITE_LOCK_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    process.env.SITE_LOCK_PASSWORD ||
    process.env.ADMIN_PASSWORD ||
    ""
  );
}

function getConfiguredPassword(): string {
  return process.env.SITE_LOCK_PASSWORD || process.env.ADMIN_PASSWORD || "";
}

function bytesToHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hmacSha256Hex(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return bytesToHex(sig);
}

export function verifySiteLockPassword(input: string): boolean {
  const expected = getConfiguredPassword();
  if (!expected || !input) return false;
  return timingSafeEqualStr(input, expected);
}

export async function createUnlockToken(): Promise<string> {
  const secret = getSecret();
  if (!secret) throw new Error("Missing signing secret (NEXTAUTH_SECRET / ADMIN_PASSWORD)");
  const exp = String(Date.now() + SITE_LOCK_MAX_AGE * 1000);
  const sig = await hmacSha256Hex(`vault-unlock:${exp}`, secret);
  return `${exp}.${sig}`;
}

export async function verifyUnlockToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const secret = getSecret();
  if (!secret) return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const exp = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expMs = Number(exp);
  if (!Number.isFinite(expMs) || expMs < Date.now()) return false;
  const expected = await hmacSha256Hex(`vault-unlock:${exp}`, secret);
  return timingSafeEqualStr(sig, expected);
}

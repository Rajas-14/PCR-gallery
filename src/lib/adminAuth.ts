import crypto from "crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "pcr_admin_session";

function signPayload(payload: string) {
  const secret = process.env.ADMIN_SESSION_SECRET || "dev-fallback-secret";
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function createAdminToken() {
  const payload = "pcr-admin-v1";
  return `${payload}.${signPayload(payload)}`;
}

export function verifyAdminToken(token: string | undefined) {
  if (!token) return false;
  const expected = createAdminToken();
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function isAdminAuthenticated() {
  const cookieStore = await cookies();
  return verifyAdminToken(cookieStore.get(ADMIN_COOKIE)?.value);
}
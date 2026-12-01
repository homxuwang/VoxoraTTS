import { cookies } from "next/headers";
import { getUserById } from "@/lib/db/d1";
import type { Profile } from "@/types/database";

export const SESSION_COOKIE_NAME = "voxora_session";
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

interface SessionPayload {
  uid: string;
  exp: number;
}

function getSessionSecret(): string | null {
  return process.env.AUTH_SESSION_SECRET || null;
}

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (4 - (input.length % 4)) % 4);
  return new Uint8Array(Buffer.from(padded, "base64"));
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

/**
 * Signs a compact stateless session token using Web Crypto HMAC-SHA256.
 * 100% compatible with Cloudflare Workers and Node.js runtimes.
 */
export async function createSessionToken(userId: string): Promise<string> {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error("AUTH_SESSION_SECRET is not configured.");
  }

  const payload: SessionPayload = {
    uid: userId,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };

  const payloadEncoded = toBase64Url(
    new TextEncoder().encode(JSON.stringify(payload))
  );
  const key = await importHmacKey(secret);
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payloadEncoded)
  );

  return `${payloadEncoded}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;
  const secret = getSessionSecret();
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadEncoded, sigEncoded] = parts;
  if (!payloadEncoded || !sigEncoded) return null;

  try {
    const key = await importHmacKey(secret);
    const sigBytes = fromBase64Url(sigEncoded);
    const sigBuffer = sigBytes.buffer.slice(
      sigBytes.byteOffset,
      sigBytes.byteOffset + sigBytes.byteLength
    ) as ArrayBuffer;
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBuffer,
      new TextEncoder().encode(payloadEncoded)
    );

    if (!valid) return null;

    const json = new TextDecoder().decode(fromBase64Url(payloadEncoded));
    const payload = JSON.parse(json) as SessionPayload;

    if (!payload.uid || typeof payload.exp !== "number") return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;

    return payload;
  } catch {
    return null;
  }
}

export async function getSessionUserId(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const payload = await verifySessionToken(raw);
    return payload?.uid ?? null;
  } catch {
    return null;
  }
}

export async function getSessionProfile(): Promise<Profile | null> {
  const userId = await getSessionUserId();
  if (!userId) return null;
  return getUserById(userId);
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

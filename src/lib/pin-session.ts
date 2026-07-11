import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { PinUser } from "@/lib/pin";

const COOKIE = "pin_session";

function secret() {
  const value = process.env.PIN_SESSION_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!value) throw new Error("Missing PIN_SESSION_SECRET or NEXTAUTH_SECRET");
  return new TextEncoder().encode(value);
}

export async function setPinSession(user: PinUser) {
  const token = await new SignJWT({
    name: user.name,
    phone: user.phone,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setExpirationTime("30m")
    .sign(secret());

  cookies().set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}

export async function clearPinSession() {
  cookies().delete(COOKIE);
}

export async function getPinSession(): Promise<PinUser | null> {
  const token = cookies().get(COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub || !payload.role) return null;
    return {
      id: payload.sub,
      name: String(payload.name ?? ""),
      phone: payload.phone ? String(payload.phone) : null,
      role: payload.role as "admin" | "staff",
    };
  } catch {
    return null;
  }
}

export async function requirePinAdmin() {
  const user = await getPinSession();
  if (!user || user.role !== "admin") {
    throw new Error("Admin PIN required");
  }
  return user;
}

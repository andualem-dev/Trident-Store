import { getPinSession } from "@/lib/pin-session";

const STUB_STAFF_ID = "22222222-2222-2222-2222-222222222222";

export type AppUser = {
  id: string;
  name: string;
  role: "admin" | "staff";
};

/** No login gate — returns PIN session if set, otherwise a stub staff context. */
export async function requireUser(): Promise<AppUser> {
  const pinUser = await getPinSession();
  if (pinUser) {
    return { id: pinUser.id, name: pinUser.name, role: pinUser.role };
  }
  return { id: STUB_STAFF_ID, name: "Staff", role: "staff" };
}

export async function requireAdmin(): Promise<AppUser> {
  const pinUser = await getPinSession();
  if (pinUser?.role === "admin") {
    return { id: pinUser.id, name: pinUser.name, role: pinUser.role };
  }
  throw new Error("Admin PIN required");
}

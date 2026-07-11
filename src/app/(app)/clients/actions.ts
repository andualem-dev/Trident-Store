"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { verifyPin } from "@/lib/pin";
import { requireUser } from "@/lib/session";
import { setPinSession } from "@/lib/pin-session";

async function getContext() {
  const user = await requireUser();
  return { userId: user.id, isAdmin: user.role === "admin" };
}

async function requireAdminPin(pin: string) {
  const staff = await verifyPin(pin);
  if (!staff) return { error: "PIN not recognized" as const };
  if (staff.role !== "admin") return { error: "Admin access required" as const };
  await setPinSession(staff);
  return { staff };
}

export async function createClientRecord(formData: FormData) {
  await getContext();
  const payload = {
    name: String(formData.get("name") || "").trim(),
    phone: String(formData.get("phone") || "").trim(),
    email: (formData.get("email") as string) || null,
    address: (formData.get("address") as string) || null,
  };
  if (!payload.name || !payload.phone) return { error: "Name and phone are required" };
  try {
    const data = await prisma.client.create({ data: payload });
    revalidatePath("/clients");
    return { error: null, id: data.id };
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Could not create client";
    return { error: message };
  }
}

export async function updateClient(id: string, formData: FormData) {
  const { isAdmin } = await getContext();
  if (!isAdmin) return { error: "Only admins can edit clients" };
  const payload = {
    name: String(formData.get("name") || "").trim(),
    phone: String(formData.get("phone") || "").trim(),
    email: (formData.get("email") as string) || null,
    address: (formData.get("address") as string) || null,
  };
  try {
    await prisma.client.update({ where: { id }, data: payload });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Could not update client";
    return { error: message };
  }
  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  return { error: null };
}

/** Soft-deactivate/reactivate. Pass admin PIN, or omit if an admin PIN session already exists. */
export async function setClientActive(id: string, isActive: boolean, pin?: string) {
  if (pin) {
    const auth = await requireAdminPin(pin);
    if ("error" in auth) return auth;
  } else {
    const { isAdmin } = await getContext();
    if (!isAdmin) return { error: "Admin access required" };
  }

  try {
    await prisma.client.update({ where: { id }, data: { isActive } });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Could not update client";
    return { error: message };
  }
  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  return { error: null };
}

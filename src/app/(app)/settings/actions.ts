"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  createStaffUser,
  listStaffUsers,
  setStaffActive,
  updateStaffUser,
  updateStaffUserRole,
} from "@/lib/pin";
import { requirePinAdmin } from "@/lib/pin-session";

export async function getBusinessSettings() {
  await requirePinAdmin();
  const row = await prisma.settings.findFirst({ where: { id: 1 } });
  return (
    row ?? {
      businessName: "Trident Stores",
      address: null,
      phone: null,
      email: null,
      logoUrl: null,
      currency: "ETB",
    }
  );
}

export async function saveBusinessSettings(formData: FormData) {
  await requirePinAdmin();
  const businessName = String(formData.get("business_name") || "").trim();
  if (!businessName) return { error: "Business name is required" };

  const payload = {
    businessName,
    address: String(formData.get("address") || "").trim() || null,
    phone: String(formData.get("phone") || "").trim() || null,
    email: String(formData.get("email") || "").trim() || null,
    logoUrl: String(formData.get("logo_url") || "").trim() || null,
  };

  await prisma.settings.upsert({
    where: { id: 1 },
    create: { id: 1, ...payload },
    update: payload,
  });

  revalidatePath("/settings");
  return { error: null };
}

export async function listStaff() {
  await requirePinAdmin();
  return listStaffUsers();
}

export async function createStaff(formData: FormData) {
  const admin = await requirePinAdmin();
  const name = String(formData.get("name") || "").trim();
  const phone = String(formData.get("phone") || "").trim() || null;
  const pin = String(formData.get("pin") || "").replace(/\D/g, "");
  const role = (formData.get("role") as "admin" | "staff") || "staff";

  if (!name || pin.length !== 4) {
    return { error: "Name and a 4-digit PIN are required" };
  }

  try {
    await createStaffUser({ name, phone, pin, role });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Could not create staff";
    return { error: message };
  }

  revalidatePath("/settings");
  return { error: null, actorId: admin.id };
}

export async function updateStaff(formData: FormData) {
  await requirePinAdmin();
  const id = String(formData.get("id") || "");
  const name = String(formData.get("name") || "").trim();
  const phone = String(formData.get("phone") || "").trim() || null;
  const pinRaw = String(formData.get("pin") || "").replace(/\D/g, "");
  const role = (formData.get("role") as "admin" | "staff") || "staff";

  if (!id || !name) return { error: "Name is required" };
  if (pinRaw && pinRaw.length !== 4) return { error: "PIN must be 4 digits" };

  try {
    await updateStaffUser(id, {
      name,
      phone,
      role,
      pin: pinRaw || undefined,
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Could not update staff";
    return { error: message };
  }

  revalidatePath("/settings");
  return { error: null };
}

export async function updateStaffRole(id: string, role: "admin" | "staff") {
  await requirePinAdmin();
  try {
    await updateStaffUserRole(id, role);
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Could not update role";
    return { error: message };
  }
  revalidatePath("/settings");
  return { error: null };
}

export async function toggleStaffActive(id: string, currentUserId: string, activate: boolean) {
  await requirePinAdmin();
  if (id === currentUserId && !activate) {
    return { error: "You can't deactivate your own account" };
  }
  try {
    await setStaffActive(id, activate);
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Could not update staff status";
    return { error: message };
  }
  revalidatePath("/settings");
  return { error: null };
}

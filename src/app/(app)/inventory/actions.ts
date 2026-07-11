"use server";
import { revalidatePath } from "next/cache";
import { ItemStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

async function getAdminContext() {
  const user = await requireUser();
  return { userId: user.id, isAdmin: user.role === "admin" };
}

export async function createItem(formData: FormData) {
  const { isAdmin } = await getAdminContext();
  if (!isAdmin) return { error: "Only admins can manage inventory" };
  const payload = {
    name: String(formData.get("name") || "").trim(),
    category: (formData.get("category") as string) || null,
    brand: (formData.get("brand") as string) || null,
    model: (formData.get("model") as string) || null,
    serialNumber: (formData.get("serial_number") as string) || null,
    condition: (formData.get("condition") as string) || null,
    dailyRate: Number(formData.get("daily_rate") || 0),
    status: (formData.get("status") as ItemStatus) || ItemStatus.available,
  };
  if (!payload.name) return { error: "Name is required" };
  try {
    await prisma.item.create({ data: payload });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Could not create item";
    return { error: message };
  }
  revalidatePath("/inventory");
  return { error: null };
}

export async function updateItem(id: string, formData: FormData) {
  const { isAdmin } = await getAdminContext();
  if (!isAdmin) return { error: "Only admins can manage inventory" };
  const payload = {
    name: String(formData.get("name") || "").trim(),
    category: (formData.get("category") as string) || null,
    brand: (formData.get("brand") as string) || null,
    model: (formData.get("model") as string) || null,
    serialNumber: (formData.get("serial_number") as string) || null,
    condition: (formData.get("condition") as string) || null,
    dailyRate: Number(formData.get("daily_rate") || 0),
    status: (formData.get("status") as ItemStatus) || ItemStatus.available,
  };
  if (!payload.name) return { error: "Name is required" };
  try {
    await prisma.item.update({ where: { id }, data: payload });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Could not update item";
    return { error: message };
  }
  revalidatePath("/inventory");
  return { error: null };
}

export async function deleteItem(id: string) {
  const { isAdmin } = await getAdminContext();
  if (!isAdmin) return { error: "Only admins can delete inventory" };
  try {
    await prisma.item.delete({ where: { id } });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Could not delete item";
    return { error: message };
  }
  revalidatePath("/inventory");
  return { error: null };
}

export async function toggleMaintenance(id: string, currentlyMaintenance: boolean) {
  const { isAdmin } = await getAdminContext();
  if (!isAdmin) return { error: "Only admins can change maintenance status" };
  const next = currentlyMaintenance ? ItemStatus.available : ItemStatus.maintenance;
  try {
    await prisma.item.update({ where: { id }, data: { status: next } });
    if (!currentlyMaintenance) {
      await prisma.maintenanceLog.create({
        data: { itemId: id, startDate: new Date() },
      });
    } else {
      await prisma.maintenanceLog.updateMany({
        where: { itemId: id, endDate: null },
        data: { endDate: new Date() },
      });
    }
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Could not update maintenance";
    return { error: message };
  }
  revalidatePath("/inventory");
  return { error: null };
}

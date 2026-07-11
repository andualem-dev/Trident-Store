import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

export type PinUser = {
  id: string;
  name: string;
  phone: string | null;
  role: "admin" | "staff";
};

type UserRow = {
  id: string;
  name: string;
  phone: string | null;
  role: "admin" | "staff";
  pin_hash: string;
  is_active: boolean;
};

function isSupabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

async function loadUsers(activeOnly = false): Promise<UserRow[]> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseAdmin();
    let query = supabase.from("users").select("id, name, phone, role, pin_hash, is_active");
    if (activeOnly) query = query.eq("is_active", true);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []) as UserRow[];
  }

  const rows = await prisma.user.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    select: {
      id: true,
      name: true,
      phone: true,
      role: true,
      pinHash: true,
      isActive: true,
    },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    phone: r.phone,
    role: r.role,
    pin_hash: r.pinHash,
    is_active: r.isActive,
  }));
}

/** Verify PIN against active users only. */
export async function verifyPin(pin: string): Promise<PinUser | null> {
  const normalized = pin.replace(/\D/g, "");
  if (normalized.length !== 4) return null;

  const users = await loadUsers(true);
  for (const row of users) {
    const ok = await bcrypt.compare(normalized, row.pin_hash);
    if (ok) {
      return {
        id: row.id,
        name: row.name,
        phone: row.phone,
        role: row.role,
      };
    }
  }
  return null;
}

export async function hashPin(pin: string) {
  const normalized = pin.replace(/\D/g, "");
  if (normalized.length !== 4) {
    throw new Error("PIN must be exactly 4 digits");
  }
  return bcrypt.hash(normalized, 10);
}

export async function listStaffUsers() {
  const users = await loadUsers(false);
  return users.map(({ id, name, phone, role, is_active }) => ({
    id,
    name,
    phone,
    role,
    isActive: is_active,
  }));
}

export async function createStaffUser(input: {
  name: string;
  phone: string | null;
  pin: string;
  role: "admin" | "staff";
}) {
  const pinHash = await hashPin(input.pin);
  const id = crypto.randomUUID();

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseAdmin();
    const { error } = await supabase.from("users").insert({
      id,
      name: input.name,
      phone: input.phone,
      role: input.role,
      pin_hash: pinHash,
      is_active: true,
    });
    if (error) throw new Error(error.message);
    return id;
  }

  await prisma.user.create({
    data: {
      id,
      name: input.name,
      phone: input.phone,
      role: input.role,
      pinHash,
      isActive: true,
    },
  });
  return id;
}

export async function updateStaffUserRole(id: string, role: "admin" | "staff") {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseAdmin();
    const { error } = await supabase.from("users").update({ role }).eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  await prisma.user.update({ where: { id }, data: { role } });
}

export async function setStaffActive(id: string, isActive: boolean) {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseAdmin();
    const { error } = await supabase.from("users").update({ is_active: isActive }).eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  await prisma.user.update({ where: { id }, data: { isActive } });
}

export async function updateStaffUser(
  id: string,
  input: { name: string; phone: string | null; pin?: string; role: "admin" | "staff" }
) {
  const pinHash = input.pin ? await hashPin(input.pin) : undefined;

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseAdmin();
    const { error } = await supabase
      .from("users")
      .update({
        name: input.name,
        phone: input.phone,
        role: input.role,
        ...(pinHash ? { pin_hash: pinHash } : {}),
      })
      .eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }

  await prisma.user.update({
    where: { id },
    data: {
      name: input.name,
      phone: input.phone,
      role: input.role,
      ...(pinHash ? { pinHash } : {}),
    },
  });
}

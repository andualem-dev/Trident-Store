"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BookingKind, BookingStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyPin } from "@/lib/pin";

function parseLocal(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, m - 1, day);
}

function fmtToday() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

type CreatePayload = {
  clientId: string;
  startDate: string;
  endDate: string;
  pin: string;
  items: { itemId: string; dailyRate: number }[];
};

async function resolveStaff(pin: string) {
  const staff = await verifyPin(pin);
  if (!staff) return { error: "PIN not recognized" as const };
  return { staff };
}

function validatePayload(payload: CreatePayload) {
  if (!payload.pin || payload.pin.replace(/\D/g, "").length !== 4) {
    return { error: "Staff PIN is required" };
  }
  if (!payload.clientId) return { error: "Pick a client" };
  if (!payload.items.length) return { error: "Add at least one item" };
  if (parseLocal(payload.endDate) < parseLocal(payload.startDate)) {
    return { error: "End date is before start date" };
  }
  return null;
}

function calcTotals(payload: CreatePayload) {
  const days = Math.max(
    1,
    Math.round((+parseLocal(payload.endDate) - +parseLocal(payload.startDate)) / 86400000)
  );
  const totalPrice = payload.items.reduce((s, i) => s + i.dailyRate * days, 0);
  const startDate = new Date(payload.startDate);
  const endDate = new Date(payload.endDate);
  return { days, totalPrice, startDate, endDate };
}

function mapCreateError(e: unknown) {
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2010" || e.message.toLowerCase().includes("exclusion")) {
      return {
        error:
          "One of the items is already booked for those dates. Adjust the dates or remove the conflicting item.",
      };
    }
  }
  const message = e instanceof Error ? e.message : "Could not save";
  if (message.toLowerCase().includes("exclusion")) {
    return {
      error:
        "One of the items is already booked for those dates. Adjust the dates or remove the conflicting item.",
    };
  }
  if (message.toLowerCase().includes("maintenance") || message.toLowerCase().includes("retired")) {
    return { error: message };
  }
  return { error: message };
}

function revalidateAll(bookingId: string) {
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath(`/rentals/${bookingId}`);
  revalidatePath("/bookings");
  revalidatePath("/rentals");
  revalidatePath("/");
}

/** Advance reservation — customer picks up later (status: booked). */
export async function createBooking(payload: CreatePayload) {
  const validation = validatePayload(payload);
  if (validation) return validation;

  const staffResult = await resolveStaff(payload.pin);
  if ("error" in staffResult) return staffResult;

  const today = fmtToday();
  if (parseLocal(payload.startDate) < parseLocal(today)) {
    return { error: "Booking start date cannot be in the past" };
  }

  const { totalPrice, startDate, endDate } = calcTotals(payload);
  const staffId = staffResult.staff.id;

  try {
    const booking = await prisma.$transaction(async (tx) => {
      const created = await tx.booking.create({
        data: {
          clientId: payload.clientId,
          rentedByStaffId: staffId,
          kind: BookingKind.booking,
          startDate,
          endDate,
          totalPrice,
          status: BookingStatus.booked,
        },
      });

      await tx.bookingItem.createMany({
        data: payload.items.map((i) => ({
          bookingId: created.id,
          itemId: i.itemId,
          dailyRateAtBooking: i.dailyRate,
          startDate,
          endDate,
          isActive: true,
        })),
      });

      return created;
    });

    revalidateAll(booking.id);
    redirect(`/bookings/${booking.id}`);
  } catch (e: unknown) {
    return mapCreateError(e);
  }
}

/** Walk-in rental — customer takes gear now (status: checked out). */
export async function createRental(payload: CreatePayload) {
  const validation = validatePayload(payload);
  if (validation) return validation;

  const staffResult = await resolveStaff(payload.pin);
  if ("error" in staffResult) return staffResult;

  const { totalPrice, startDate, endDate } = calcTotals(payload);
  const staffId = staffResult.staff.id;

  try {
    const booking = await prisma.$transaction(async (tx) => {
      const created = await tx.booking.create({
        data: {
          clientId: payload.clientId,
          rentedByStaffId: staffId,
          kind: BookingKind.rental,
          startDate,
          endDate,
          totalPrice,
          status: BookingStatus.checked_out,
        },
      });

      await tx.bookingItem.createMany({
        data: payload.items.map((i) => ({
          bookingId: created.id,
          itemId: i.itemId,
          dailyRateAtBooking: i.dailyRate,
          startDate,
          endDate,
          isActive: true,
        })),
      });

      await tx.checkoutLog.create({
        data: { bookingId: created.id, checkedOutBy: staffId },
      });

      return created;
    });

    revalidateAll(booking.id);
    redirect(`/rentals/${booking.id}`);
  } catch (e: unknown) {
    return mapCreateError(e);
  }
}

"use server";
import { revalidatePath } from "next/cache";
import { BookingKind, BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyPin } from "@/lib/pin";
import { requireUser } from "@/lib/session";

function revalidateBooking(bookingId: string) {
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath(`/rentals/${bookingId}`);
  revalidatePath("/bookings");
  revalidatePath("/rentals");
  revalidatePath("/");
}

async function resolveStaff(pin: string) {
  if (!pin || pin.replace(/\D/g, "").length !== 4) {
    return { error: "Staff PIN is required" as const };
  }
  const staff = await verifyPin(pin);
  if (!staff) return { error: "PIN not recognized" as const };
  return { staff };
}

export async function checkOut(bookingId: string, pin: string) {
  const staffResult = await resolveStaff(pin);
  if ("error" in staffResult) return staffResult;

  const updated = await prisma.booking.updateMany({
    where: { id: bookingId, status: BookingStatus.booked, kind: BookingKind.booking },
    data: { status: BookingStatus.checked_out, kind: BookingKind.rental },
  });

  if (updated.count === 0) return { error: "Booking is not in Booked status" };

  try {
    await prisma.checkoutLog.create({
      data: { bookingId, checkedOutBy: staffResult.staff.id },
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Could not log checkout";
    return { error: message };
  }

  revalidateBooking(bookingId);
  return { error: null };
}

export async function undoCheckOut(bookingId: string) {
  await requireUser();

  const updated = await prisma.booking.updateMany({
    where: { id: bookingId, status: BookingStatus.checked_out, kind: BookingKind.rental },
    data: { status: BookingStatus.booked, kind: BookingKind.booking },
  });

  if (updated.count === 0) return { error: "Nothing to undo" };

  const log = await prisma.checkoutLog.findFirst({
    where: { bookingId },
    orderBy: { checkedOutAt: "desc" },
    select: { id: true },
  });

  if (log) {
    await prisma.checkoutLog.delete({ where: { id: log.id } });
  }

  revalidateBooking(bookingId);
  return { error: null };
}

export async function checkIn(bookingId: string, pin: string) {
  const staffResult = await resolveStaff(pin);
  if ("error" in staffResult) return staffResult;

  const updated = await prisma.booking.updateMany({
    where: {
      id: bookingId,
      status: { in: [BookingStatus.checked_out, BookingStatus.overdue] },
    },
    data: { status: BookingStatus.returned },
  });

  if (updated.count === 0) return { error: "Booking is not checked out" };

  try {
    await prisma.checkinLog.create({
      data: { bookingId, checkedInBy: staffResult.staff.id },
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Could not log check-in";
    return { error: message };
  }

  revalidateBooking(bookingId);
  return { error: null };
}

export async function undoCheckIn(bookingId: string) {
  await requireUser();

  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, status: BookingStatus.returned },
    select: { endDate: true },
  });

  if (!booking) return { error: "Nothing to undo" };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(booking.endDate);
  end.setHours(0, 0, 0, 0);
  const restoreStatus = end < today ? BookingStatus.overdue : BookingStatus.checked_out;

  await prisma.booking.update({
    where: { id: bookingId },
    data: { status: restoreStatus },
  });

  const log = await prisma.checkinLog.findFirst({
    where: { bookingId },
    orderBy: { checkedInAt: "desc" },
    select: { id: true },
  });

  if (log) {
    await prisma.checkinLog.delete({ where: { id: log.id } });
  }

  revalidateBooking(bookingId);
  return { error: null };
}

export async function cancelBooking(bookingId: string) {
  await requireUser();

  const updated = await prisma.booking.updateMany({
    where: { id: bookingId, status: BookingStatus.booked },
    data: { status: BookingStatus.cancelled },
  });

  if (updated.count === 0) return { error: "Only Booked rentals can be cancelled" };
  revalidateBooking(bookingId);
  return { error: null };
}

export async function addPayment(input: {
  bookingId: string;
  amount: number;
  method: string;
  pin: string;
}) {
  const staffResult = await resolveStaff(input.pin);
  if ("error" in staffResult) return staffResult;

  const { bookingId, amount, method } = input;

  if (!bookingId || !amount || amount <= 0) return { error: "Enter a valid amount" };
  if (method !== "cash" && method !== "bank_transfer") {
    return { error: "Choose cash or bank transfer" };
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { id: true, clientId: true, status: true, totalPrice: true },
  });
  if (!booking) return { error: "Booking not found" };
  if (booking.status === BookingStatus.cancelled) return { error: "Cannot pay a cancelled booking" };

  const existing = await prisma.payment.aggregate({
    where: { bookingId },
    _sum: { amount: true },
  });
  const alreadyPaid = Number(existing._sum.amount ?? 0);
  const total = Number(booking.totalPrice);
  if (alreadyPaid + amount > total + 0.001) {
    return { error: `Payment exceeds balance due (${(total - alreadyPaid).toFixed(2)})` };
  }

  try {
    await prisma.payment.create({
      data: {
        bookingId,
        amount,
        method,
        recordedBy: staffResult.staff.id,
      },
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Could not record payment";
    return { error: message };
  }

  revalidateBooking(bookingId);
  revalidatePath(`/clients/${booking.clientId}`);
  revalidatePath("/clients");
  revalidatePath("/reports");
  return { error: null };
}

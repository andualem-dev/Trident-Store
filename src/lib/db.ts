import { BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Flag checked-out bookings past end_date as overdue. */
export async function flagOverdue() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  await prisma.booking.updateMany({
    where: {
      status: BookingStatus.checked_out,
      endDate: { lt: today },
    },
    data: { status: BookingStatus.overdue },
  });
}

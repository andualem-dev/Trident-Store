import Link from "next/link";
import { BookingKind, BookingStatus } from "@prisma/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { statusBadge } from "@/components/booking-status";
import { BookingFilters } from "@/components/bookings/booking-filters";
import { cn, formatCurrency, fmtDate } from "@/lib/utils";
import { decimalToNumber } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { BookingStatus as BookingStatusType } from "@/lib/types";
import { Plus } from "lucide-react";

const STATUS_ROW: Record<BookingStatusType, string> = {
  booked: "border-l-blue-500",
  checked_out: "border-l-amber-500",
  overdue: "border-l-red-500 bg-red-50/50",
  returned: "border-l-emerald-500",
  cancelled: "border-l-slate-300 opacity-70",
};

export default async function RentalsPage({
  searchParams,
}: {
  searchParams: { status?: string; q?: string };
}) {
  const validStatuses: BookingStatusType[] = [
    "checked_out",
    "returned",
    "overdue",
    "cancelled",
  ];
  const status = searchParams.status as BookingStatusType | undefined;
  const statusFilter =
    status && validStatuses.includes(status) ? (status as BookingStatus) : undefined;

  const rentals = await prisma.booking.findMany({
    where: {
      kind: BookingKind.rental,
      ...(statusFilter ? { status: statusFilter } : {}),
    },
    include: {
      client: { select: { name: true, phone: true } },
      rentedByStaff: { select: { name: true } },
    },
    orderBy: { startDate: "desc" },
  });

  const rentalIds = rentals.map((b) => b.id);
  const rentalItems = rentalIds.length
    ? await prisma.bookingItem.findMany({
        where: { bookingId: { in: rentalIds } },
        include: { item: { select: { name: true } } },
      })
    : [];

  const itemsByRental: Record<string, string[]> = {};
  for (const row of rentalItems) {
    const name = row.item?.name;
    if (!name) continue;
    if (!itemsByRental[row.bookingId]) itemsByRental[row.bookingId] = [];
    itemsByRental[row.bookingId].push(name);
  }

  const q = (searchParams.q || "").trim().toLowerCase();
  const visible = q
    ? rentals.filter((b) =>
        [b.client?.name, b.client?.phone, b.rentedByStaff?.name]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q)
      )
    : rentals;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Rentals</h1>
          <p className="text-muted-foreground">
            Gear customers have taken — walk-ins and picked-up bookings.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/rentals/new">
            <Plus /> New Rental
          </Link>
        </Button>
      </div>

      <BookingFilters
        current={status || ""}
        statuses={["checked_out", "overdue", "returned", "cancelled"]}
      />

      {visible.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            No rentals match.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {visible.map((b) => {
            const names = itemsByRental[b.id] || [];
            return (
              <Link
                key={b.id}
                href={`/rentals/${b.id}`}
                className={cn(
                  "block rounded-xl border border-l-4 bg-card p-4 hover:shadow-sm",
                  STATUS_ROW[b.status]
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {statusBadge(b.status)}
                    <span className="font-semibold">{b.client?.name ?? "—"}</span>
                    <span className="text-sm text-muted-foreground">{b.client?.phone}</span>
                  </div>
                  <span className="text-sm font-semibold">
                    {formatCurrency(decimalToNumber(b.totalPrice))}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1">
                    {names.length === 0 ? (
                      <span className="text-xs text-muted-foreground">No items</span>
                    ) : (
                      names.map((name) => (
                        <span
                          key={name}
                          className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium"
                        >
                          {name}
                        </span>
                      ))
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {fmtDate(b.startDate)} → {fmtDate(b.endDate)}
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Rented by:{" "}
                  <span className="font-medium text-foreground">
                    {b.rentedByStaff?.name ?? "—"}
                  </span>
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

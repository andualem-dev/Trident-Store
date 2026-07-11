import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingStatus } from "@prisma/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { statusBadge } from "@/components/booking-status";
import { CheckOutInActions, AddPaymentButton } from "@/components/booking-actions";
import { formatCurrency, fmtDate } from "@/lib/utils";
import { decimalToNumber } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { ArrowLeft } from "lucide-react";

export default async function BookingDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const booking = await prisma.booking.findUnique({
    where: { id: params.id },
    include: {
      client: { select: { id: true, name: true, phone: true, email: true } },
      rentedByStaff: { select: { name: true } },
      bookingItems: {
        include: {
          item: { select: { id: true, name: true, brand: true, model: true } },
        },
      },
      payments: {
        include: { recorder: { select: { name: true } } },
        orderBy: { paidAt: "desc" },
      },
      checkoutLog: {
        include: { staff: { select: { name: true } } },
        orderBy: { checkedOutAt: "desc" },
        take: 1,
      },
      checkinLog: {
        include: { staff: { select: { name: true } } },
        orderBy: { checkedInAt: "desc" },
        take: 1,
      },
    },
  });
  if (!booking) notFound();

  const checkout = booking.checkoutLog[0] ?? null;
  const checkin = booking.checkinLog[0] ?? null;

  const days = Math.max(
    1,
    Math.round(
      (+new Date(booking.endDate) - +new Date(booking.startDate)) / 86400000
    )
  );

  const paid = booking.payments.reduce((s, p) => s + decimalToNumber(p.amount), 0);
  const balance = decimalToNumber(booking.totalPrice) - paid;
  const canPay = booking.status !== BookingStatus.cancelled;
  const listHref = booking.kind === "rental" ? "/rentals" : "/bookings";
  const listLabel = booking.kind === "rental" ? "All rentals" : "All bookings";
  const typeLabel = booking.kind === "rental" ? "Rental" : "Booking";

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Button asChild variant="ghost" size="sm">
        <Link href={listHref}>
          <ArrowLeft /> {listLabel}
        </Link>
      </Button>

      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge variant="outline">{typeLabel}</Badge>
                {statusBadge(booking.status)}
                <span className="text-sm text-muted-foreground">
                  Created {fmtDate(booking.createdAt)}
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight">
                {booking.client ? (
                  <Link href={`/clients/${booking.client.id}`} className="hover:underline">
                    {booking.client.name}
                  </Link>
                ) : (
                  "Unknown client"
                )}
              </h1>
              <p className="text-sm text-muted-foreground">{booking.client?.phone}</p>
              <p className="text-sm">
                Rented by:{" "}
                <span className="font-medium text-foreground">
                  {booking.rentedByStaff?.name ?? "—"}
                </span>
              </p>
            </div>
            <div className="text-right">
              <div className="text-sm text-muted-foreground">
                {fmtDate(booking.startDate)} → {fmtDate(booking.endDate)}
              </div>
              <div className="text-xs text-muted-foreground">
                {days} day{days > 1 ? "s" : ""}
              </div>
            </div>
          </div>

          <Separator className="my-4" />

          <div className="space-y-3">
            {booking.bookingItems.map((row) => {
              const it = row.item;
              const lineTotal = decimalToNumber(row.dailyRateAtBooking) * days;
              return (
                <div key={row.itemId} className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{it?.name ?? "Item"}</div>
                    <div className="text-xs text-muted-foreground">
                      {[it?.brand, it?.model].filter(Boolean).join(" ")}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-xs text-muted-foreground">
                      {formatCurrency(decimalToNumber(row.dailyRateAtBooking))} × {days}
                    </div>
                    <div className="font-semibold">{formatCurrency(lineTotal)}</div>
                  </div>
                </div>
              );
            })}
            {booking.bookingItems.length === 0 && (
              <p className="py-4 text-center text-sm text-muted-foreground">No items</p>
            )}
          </div>

          <Separator className="my-4" />

          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total</span>
              <span className="font-bold text-base">{formatCurrency(decimalToNumber(booking.totalPrice))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Amount paid</span>
              <span className="font-medium text-emerald-700">{formatCurrency(paid)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Balance due</span>
              <span
                className={`font-bold ${balance > 0 ? "text-destructive" : "text-emerald-700"}`}
              >
                {formatCurrency(balance)}
              </span>
            </div>
          </div>

          {(checkout || checkin) && (
            <>
              <Separator className="my-4" />
              <div className="space-y-1 text-sm text-muted-foreground">
                {checkout &&
                  booking.status !== BookingStatus.booked &&
                  booking.status !== BookingStatus.cancelled && (
                    <p>
                      Checked out by:{" "}
                      <span className="font-medium text-foreground">
                        {checkout.staff?.name ?? "—"}
                      </span>
                      {checkout.checkedOutAt && (
                        <span className="text-muted-foreground">
                          {" "}
                          · {fmtDate(checkout.checkedOutAt)}
                        </span>
                      )}
                    </p>
                  )}
                {checkin && booking.status === BookingStatus.returned && (
                    <p>
                      Checked in by:{" "}
                      <span className="font-medium text-foreground">
                        {checkin.staff?.name ?? "—"}
                      </span>
                      {checkin.checkedInAt && (
                        <span className="text-muted-foreground">
                          {" "}
                          · {fmtDate(checkin.checkedInAt)}
                        </span>
                      )}
                    </p>
                  )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <CheckOutInActions bookingId={booking.id} status={booking.status} />
        {canPay && (
          <AddPaymentButton
            bookingId={booking.id}
            total={decimalToNumber(booking.totalPrice)}
            paid={paid}
            balance={balance}
          />
        )}
      </div>

      <Card>
        <CardHeader className="py-4">
          <CardTitle className="text-base">Payments</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          {booking.payments.length === 0 && (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No payments recorded yet.
            </p>
          )}
          {booking.payments.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-md border p-3 text-sm"
            >
              <div>
                <div className="font-medium">{formatCurrency(decimalToNumber(p.amount))}</div>
                <div className="text-xs text-muted-foreground">
                  {fmtDate(p.paidAt)} · Recorded by: {p.recorder?.name ?? "—"}
                </div>
              </div>
              <Badge variant="secondary" className="capitalize">
                {p.method === "bank_transfer" ? "Bank transfer" : p.method}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

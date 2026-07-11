import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ClientFormDialog } from "@/components/clients/client-form-dialog";
import { statusBadge } from "@/components/booking-status";
import { formatCurrency, fmtDate } from "@/lib/utils";
import { decimalToNumber } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { Phone, Mail, MapPin, ArrowLeft } from "lucide-react";

export default async function ClientDetailPage({ params }: { params: { id: string } }) {
  const user = await requireUser();
  const isAdmin = user.role === "admin";

  const client = await prisma.client.findUnique({ where: { id: params.id } });
  if (!client) notFound();

  const bookings = await prisma.booking.findMany({
    where: { clientId: params.id },
    orderBy: { createdAt: "desc" },
  });

  const bookingIds = bookings.map((b) => b.id);
  const payments = bookingIds.length
    ? await prisma.payment.findMany({
        where: { bookingId: { in: bookingIds } },
        select: { bookingId: true, amount: true },
      })
    : [];

  const paidByBooking: Record<string, number> = {};
  for (const p of payments) {
    paidByBooking[p.bookingId] = (paidByBooking[p.bookingId] || 0) + decimalToNumber(p.amount);
  }

  const outstanding = bookings
    .filter((b) => b.status !== BookingStatus.cancelled)
    .reduce(
      (sum, b) => sum + Math.max(0, decimalToNumber(b.totalPrice) - (paidByBooking[b.id] || 0)),
      0
    );

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Button asChild variant="ghost" size="sm">
        <Link href="/clients">
          <ArrowLeft /> All clients
        </Link>
      </Button>

      <Card>
        <CardContent className="flex flex-wrap items-start justify-between gap-4 p-5">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight">{client.name}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Phone className="h-4 w-4" />
                {client.phone}
              </span>
              {client.email && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-4 w-4" />
                  {client.email}
                </span>
              )}
              {client.address && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  {client.address}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!client.isActive && <Badge variant="outline">Inactive</Badge>}
            {outstanding > 0 ? (
              <Badge variant="destructive" className="text-sm">
                Outstanding: {formatCurrency(outstanding)}
              </Badge>
            ) : (
              <Badge variant="success" className="text-sm">
                No balance
              </Badge>
            )}
            {isAdmin && (
              <ClientFormDialog
                client={client}
                trigger={
                  <Button variant="outline" size="lg">
                    Edit
                  </Button>
                }
              />
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Outstanding balance</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div
            className={`rounded-lg border p-6 text-center ${
              outstanding > 0 ? "border-destructive/30 bg-destructive/5" : "bg-muted/30"
            }`}
          >
            <div className="text-sm text-muted-foreground">Across all non-cancelled bookings</div>
            <div
              className={`mt-1 text-3xl font-bold ${
                outstanding > 0 ? "text-destructive" : "text-emerald-700"
              }`}
            >
              {formatCurrency(outstanding)}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Rental history</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          {bookings.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">No rentals yet.</p>
          )}
          {bookings.map((b) => {
            const paid = paidByBooking[b.id] || 0;
            const bal = decimalToNumber(b.totalPrice) - paid;
            return (
              <Link
                key={b.id}
                href={`/bookings/${b.id}`}
                className="block rounded-lg border p-3 hover:bg-muted/50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {statusBadge(b.status)}
                    <span className="text-sm text-muted-foreground">
                      {fmtDate(b.startDate)} → {fmtDate(b.endDate)}
                    </span>
                  </div>
                  <div className="text-sm">
                    <span className="font-semibold">{formatCurrency(decimalToNumber(b.totalPrice))}</span>
                    {bal > 0 && b.status !== BookingStatus.cancelled && (
                      <span className="ml-2 text-amber-700">Bal {formatCurrency(bal)}</span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}

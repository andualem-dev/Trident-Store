import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ClientFormDialog } from "@/components/clients/client-form-dialog";
import { ClientSearchList } from "@/components/clients/client-search-list";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { decimalToNumber } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { formatCurrency } from "@/lib/utils";
import { BookingStatus } from "@prisma/client";

export default async function ClientsPage() {
  const user = await requireUser();
  const isAdmin = user.role === "admin";

  const clients = await prisma.client.findMany({ orderBy: { name: "asc" } });
  const activeCount = clients.filter((c) => c.isActive).length;

  const bookings = await prisma.booking.findMany({
    where: { status: { not: BookingStatus.cancelled } },
    select: { id: true, clientId: true, totalPrice: true },
  });
  const payments = await prisma.payment.findMany({
    select: { bookingId: true, amount: true },
  });

  const paidByBooking: Record<string, number> = {};
  for (const p of payments) {
    paidByBooking[p.bookingId] = (paidByBooking[p.bookingId] || 0) + decimalToNumber(p.amount);
  }

  const outstandingByClient: Record<string, number> = {};
  for (const b of bookings) {
    const bal = decimalToNumber(b.totalPrice) - (paidByBooking[b.id] || 0);
    if (bal > 0) {
      outstandingByClient[b.clientId] = (outstandingByClient[b.clientId] || 0) + bal;
    }
  }

  const outstandingRows = clients
    .map((c) => ({ id: c.id, name: c.name, amount: outstandingByClient[c.id] || 0 }))
    .filter((r) => r.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Clients</h1>
          <p className="text-muted-foreground">
            {activeCount} active
            {clients.length > activeCount ? ` · ${clients.length - activeCount} inactive` : ""}
          </p>
        </div>
        <ClientFormDialog trigger={<Button size="lg">New client</Button>} />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Outstanding balances</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {outstandingRows.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              All clients are settled up.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Client</TableHead>
                  <TableHead className="text-right">Outstanding</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {outstandingRows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">
                      <Link href={`/clients/${r.id}`} className="hover:underline">
                        {r.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right font-semibold text-destructive">
                      {formatCurrency(r.amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ClientSearchList
        clients={clients}
        outstandingByClient={outstandingByClient}
        isAdmin={isAdmin}
      />
    </div>
  );
}

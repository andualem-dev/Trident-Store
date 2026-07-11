import Link from "next/link";
import { BookingStatus } from "@prisma/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ReportDateRange } from "@/components/reports/report-date-range";
import { formatCurrency } from "@/lib/utils";
import { decimalToNumber } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: { from?: string; to?: string };
}) {
  const settings = await prisma.settings.findFirst({ where: { id: 1 } });
  const currency = settings?.currency ?? "ETB";

  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date();
  monthAgo.setDate(monthAgo.getDate() - 30);
  const from = searchParams.from || monthAgo.toISOString().slice(0, 10);
  const to = searchParams.to || today;

  const bookings = await prisma.booking.findMany({
    where: { status: { not: BookingStatus.cancelled } },
    select: {
      id: true,
      clientId: true,
      totalPrice: true,
      client: { select: { name: true } },
    },
  });
  const payments = await prisma.payment.findMany({
    select: { bookingId: true, amount: true },
  });
  const paidByBooking: Record<string, number> = {};
  for (const p of payments) {
    paidByBooking[p.bookingId] = (paidByBooking[p.bookingId] || 0) + decimalToNumber(p.amount);
  }

  const owedByClient: Record<string, { name: string; amount: number }> = {};
  for (const b of bookings) {
    const bal = decimalToNumber(b.totalPrice) - (paidByBooking[b.id] || 0);
    if (bal > 0) {
      const name = b.client?.name ?? "—";
      owedByClient[b.clientId] = owedByClient[b.clientId] || { name, amount: 0 };
      owedByClient[b.clientId].amount += bal;
    }
  }
  const owedRows = Object.entries(owedByClient).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.amount - a.amount);
  const totalOutstanding = owedRows.reduce((s, r) => s + r.amount, 0);

  const bi = await prisma.bookingItem.findMany({
    where: { isActive: true },
    select: { itemId: true, item: { select: { name: true } } },
  });
  const countByItem: Record<string, { name: string; count: number }> = {};
  for (const r of bi) {
    const name = r.item?.name ?? "—";
    countByItem[r.itemId] = countByItem[r.itemId] || { name, count: 0 };
    countByItem[r.itemId].count += 1;
  }
  const topItems = Object.values(countByItem).sort((a, b) => b.count - a.count).slice(0, 10);

  const fromDate = new Date(`${from}T00:00:00`);
  const toDate = new Date(`${to}T23:59:59`);
  const rangePayments = await prisma.payment.findMany({
    where: { paidAt: { gte: fromDate, lte: toDate } },
    select: { amount: true, method: true },
  });
  const rangeTotal = rangePayments.reduce((s, p) => s + decimalToNumber(p.amount), 0);
  const byMethod: Record<string, number> = {};
  for (const p of rangePayments) {
    byMethod[p.method] = (byMethod[p.method] || 0) + decimalToNumber(p.amount);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
        <p className="text-muted-foreground">Outstanding balances, top gear, and revenue.</p>
      </div>

      <ReportDateRange from={from} to={to} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Revenue in range" value={formatCurrency(rangeTotal, currency)} />
        <Stat label="Outstanding (all clients)" value={formatCurrency(totalOutstanding, currency)} tone="warn" />
        <Stat label="Rentals on file" value={String(bookings.length)} />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Revenue breakdown ({from} → {to})</CardTitle></CardHeader>
        <CardContent>
          {Object.keys(byMethod).length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No payments in this range.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {Object.entries(byMethod).map(([m, amt]) => (
                <Badge key={m} variant="secondary" className="capitalize">{m}: {formatCurrency(amt, currency)}</Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Outstanding balances by client</CardTitle>
        </CardHeader>
        <CardContent>
          {owedRows.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Everyone is settled up.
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
                {owedRows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">
                      <Link href={`/clients/${r.id}`} className="hover:underline">
                        {r.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right font-semibold text-destructive">
                      {formatCurrency(r.amount, currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Most-rented items</CardTitle></CardHeader>
        <CardContent>
          {topItems.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No rentals yet.</p>
          ) : (
            <Table>
              <TableHeader><TableRow><TableHead>Item</TableHead><TableHead className="text-right">Times rented</TableHead></TableRow></TableHeader>
              <TableBody>
                {topItems.map((r) => (
                  <TableRow key={r.name}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-right">{r.count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value, tone = "muted" }: { label: string; value: string; tone?: "muted" | "warn" }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className={`text-xl font-bold ${tone === "warn" ? "text-amber-700" : ""}`}>{value}</div>
      </CardContent>
    </Card>
  );
}

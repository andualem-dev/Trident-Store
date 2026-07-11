import Link from "next/link";
import { BookingStatus } from "@prisma/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckOutInActions } from "@/components/booking-actions";
import { BookingItemSummary } from "@/components/booking-item-summary";
import { formatCurrency, fmtDate } from "@/lib/utils";
import { decimalToNumber } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { ArrowRight, CalendarClock, LogIn, LogOut, AlertTriangle, Plus, CalendarPlus } from "lucide-react";
import { statusBadge } from "@/components/booking-status";

type BookingRow = {
  id: string;
  clientId: string;
  status: BookingStatus;
  startDate: Date;
  endDate: Date;
  totalPrice: { toString(): string };
  client: { name: string; phone: string } | null;
};

export default async function TodayPage() {
  const settings = await prisma.settings.findFirst({ where: { id: 1 } });
  const currency = settings?.currency ?? "ETB";

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayEnd = new Date(today);
  todayEnd.setHours(23, 59, 59, 999);

  const goingOut = await prisma.booking.findMany({
    where: { kind: "booking", status: BookingStatus.booked, startDate: today },
    include: { client: { select: { name: true, phone: true } } },
    orderBy: { createdAt: "asc" },
  });

  const dueBack = await prisma.booking.findMany({
    where: {
      status: { in: [BookingStatus.checked_out, BookingStatus.overdue] },
      endDate: today,
    },
    include: { client: { select: { name: true, phone: true } } },
    orderBy: { endDate: "asc" },
  });

  const overdue = await prisma.booking.findMany({
    where: { status: BookingStatus.overdue },
    include: { client: { select: { name: true, phone: true } } },
    orderBy: { endDate: "asc" },
  });

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const todayPayments = await prisma.payment.findMany({
    where: { paidAt: { gte: today, lte: todayEnd } },
    select: { amount: true },
  });
  const monthPayments = await prisma.payment.findMany({
    where: { paidAt: { gte: monthStart } },
    select: { amount: true },
  });

  const todayRevenue = todayPayments.reduce((s, p) => s + decimalToNumber(p.amount), 0);
  const monthRevenue = monthPayments.reduce((s, p) => s + decimalToNumber(p.amount), 0);

  const allBookings = [...goingOut, ...dueBack, ...overdue] as BookingRow[];
  const ids = allBookings.map((b) => b.id);

  const paidMap: Record<string, number> = {};
  if (ids.length) {
    const payments = await prisma.payment.findMany({
      where: { bookingId: { in: ids } },
      select: { bookingId: true, amount: true },
    });
    for (const p of payments) {
      paidMap[p.bookingId] = (paidMap[p.bookingId] || 0) + decimalToNumber(p.amount);
    }
  }

  const balanceOf = (b: BookingRow) => decimalToNumber(b.totalPrice) - (paidMap[b.id] || 0);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">Today</h1>
          <p className="text-muted-foreground">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href="/rentals/new"><Plus /> New Rental</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
            <Link href="/bookings/new"><CalendarPlus /> New Booking</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <RevenueCard label="Revenue today" value={formatCurrency(todayRevenue, currency)} icon={<CalendarClock className="h-5 w-5" />} />
        <RevenueCard label="Revenue this month" value={formatCurrency(monthRevenue, currency)} icon={<CalendarClock className="h-5 w-5" />} />
        <RevenueCard label="Overdue rentals" value={String(overdue.length)} icon={<AlertTriangle className="h-5 w-5" />} tone={overdue.length ? "warn" : "muted"} />
      </div>

      <TodoSection
        title="Pickups today (bookings)"
        icon={<LogOut className="h-5 w-5" />}
        tone="info"
        empty="No bookings to pick up today."
        bookings={goingOut as BookingRow[]}
        currency={currency}
        balanceOf={balanceOf}
        cta="check-out"
      />
      <TodoSection
        title="Due back today"
        icon={<LogIn className="h-5 w-5" />}
        tone="success"
        empty="Nothing due back today."
        bookings={dueBack as BookingRow[]}
        currency={currency}
        balanceOf={balanceOf}
        cta="check-in"
      />
      <TodoSection
        title="Overdue"
        icon={<AlertTriangle className="h-5 w-5" />}
        tone="warn"
        empty="No overdue rentals 🎉"
        bookings={overdue as BookingRow[]}
        currency={currency}
        balanceOf={balanceOf}
        cta="check-in"
      />
    </div>
  );
}

function RevenueCard({
  label, value, icon, tone = "muted",
}: { label: string; value: string; icon: React.ReactNode; tone?: "muted" | "warn" }) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between p-4">
        <div>
          <div className="text-sm text-muted-foreground">{label}</div>
          <div className="text-xl font-bold">{value}</div>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${tone === "warn" ? "bg-amber-100 text-amber-700" : "bg-muted text-muted-foreground"}`}>
          {icon}
        </div>
      </CardContent>
    </Card>
  );
}

function TodoSection({
  title, icon, tone, empty, bookings, currency, balanceOf, cta,
}: {
  title: string;
  icon: React.ReactNode;
  tone: "info" | "success" | "warn";
  empty: string;
  bookings: BookingRow[];
  currency: string;
  balanceOf: (b: BookingRow) => number;
  cta: "check-out" | "check-in";
}) {
  const toneClass = {
    info: "bg-blue-50 text-blue-700 border-blue-200",
    success: "bg-emerald-50 text-emerald-700 border-emerald-200",
    warn: "bg-amber-50 text-amber-700 border-amber-200",
  }[tone];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2 space-y-0 py-4">
        <span className={`flex h-9 w-9 items-center justify-center rounded-lg border ${toneClass}`}>{icon}</span>
        <CardTitle className="text-base">{title}</CardTitle>
        <span className="ml-auto text-sm text-muted-foreground">{bookings.length}</span>
      </CardHeader>
      <CardContent className="space-y-3 p-4 pt-0">
        {bookings.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>}
        {bookings.map((b) => (
          <div key={b.id} className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <Link href={`/clients/${b.clientId}`} className="font-semibold hover:underline">
                  {b.client?.name ?? "—"}
                </Link>
                {statusBadge(b.status)}
              </div>
              <BookingItemSummary bookingId={b.id} />
              <div className="text-xs text-muted-foreground">
                {fmtDate(b.startDate)} → {fmtDate(b.endDate)} · {formatCurrency(decimalToNumber(b.totalPrice), currency)}
                {balanceOf(b) > 0 && <span className="ml-2 font-medium text-amber-700">Bal {formatCurrency(balanceOf(b), currency)}</span>}
              </div>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <Button asChild variant="ghost" size="sm" className="justify-start sm:justify-center">
                <Link
                  href={
                    b.status === "booked"
                      ? `/bookings/${b.id}`
                      : `/rentals/${b.id}`
                  }
                >
                  Details <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <CheckOutInActions bookingId={b.id} status={b.status} />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

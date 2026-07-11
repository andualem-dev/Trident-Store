import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { formatCurrency, fmtDate } from "@/lib/utils";
import { decimalToNumber } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const settings = await prisma.settings.findFirst({ where: { id: 1 } });
  const booking = await prisma.booking.findUnique({
    where: { id: params.id },
    include: {
      client: { select: { name: true, phone: true, email: true, address: true } },
      bookingItems: {
        include: { item: { select: { name: true, brand: true, model: true } } },
      },
      payments: { select: { amount: true } },
    },
  });
  if (!booking) return NextResponse.json({ error: "not found" }, { status: 404 });

  const currency = settings?.currency ?? "ETB";
  const days = Math.max(
    1,
    Math.round((+new Date(booking.endDate) - +new Date(booking.startDate)) / 86400000)
  );
  const paid = booking.payments.reduce((s, p) => s + decimalToNumber(p.amount), 0);
  const balance = decimalToNumber(booking.totalPrice) - paid;

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([595, 842]); // A4
  const { width, height } = page.getSize();
  const ink = rgb(0.1, 0.1, 0.12);
  const muted = rgb(0.45, 0.45, 0.5);
  const accent = rgb(0.13, 0.2, 0.5);
  const margin = 48;
  let y = height - margin;

  const line = (text: string, opts: { x?: number; size?: number; font?: typeof font; color?: ReturnType<typeof rgb>; gap?: number } = {}) => {
    const f = opts.font ?? font;
    const size = opts.size ?? 11;
    page.drawText(text, { x: opts.x ?? margin, y, size, font: f, color: opts.color ?? ink });
    y -= (opts.gap ?? size + 6);
  };

  // Header / business
  line(settings?.businessName ?? "Trident Stores", { size: 22, font: bold, color: accent, gap: 26 });
  if (settings?.address) line(settings.address, { size: 10, color: muted });
  if (settings?.phone) line(`Phone: ${settings.phone}`, { size: 10, color: muted });
  if (settings?.email) line(`Email: ${settings.email}`, { size: 10, color: muted });

  // Invoice title (right aligned)
  y = height - margin;
  page.drawText("INVOICE", { x: width - margin - bold.widthOfTextAtSize("INVOICE", 26), y, size: 26, font: bold, color: ink });
  y -= 34;
  const meta = [
    `Invoice #: ${booking.id.slice(0, 8).toUpperCase()}`,
    `Date: ${fmtDate(new Date())}`,
    `Rental: ${fmtDate(booking.startDate)} → ${fmtDate(booking.endDate)} (${days} days)`,
  ];
  for (const m of meta) {
    page.drawText(m, { x: width - margin - font.widthOfTextAtSize(m, 10), y, size: 10, font, color: muted });
    y -= 14;
  }

  // Client block
  y = height - 230;
  line("Bill to", { size: 9, font: bold, color: muted, gap: 14 });
  line(booking.client?.name ?? "—", { size: 13, font: bold, gap: 16 });
  if (booking.client?.phone) line(booking.client.phone, { size: 10, color: muted });
  if (booking.client?.email) line(booking.client.email, { size: 10, color: muted });
  if (booking.client?.address) line(booking.client.address, { size: 10, color: muted });

  // Items table
  y -= 24;
  const colX = { name: margin, rate: 330, days: 410, amount: 470 };
  page.drawText("Item", { x: colX.name, y, size: 10, font: bold, color: muted });
  page.drawText("Rate/day", { x: colX.rate, y, size: 10, font: bold, color: muted });
  page.drawText("Days", { x: colX.days, y, size: 10, font: bold, color: muted });
  page.drawText("Amount", { x: colX.amount, y, size: 10, font: bold, color: muted });
  y -= 6;
  page.drawLine({ start: { x: margin, y }, end: { x: width - margin, y }, thickness: 1, color: muted });
  y -= 18;

  for (const row of booking.bookingItems) {
    const name = row.item?.name ?? "Item";
    const rate = decimalToNumber(row.dailyRateAtBooking);
    const amount = rate * days;
    page.drawText(name.length > 38 ? name.slice(0, 36) + "…" : name, { x: colX.name, y, size: 10, font, color: ink });
    page.drawText(formatCurrency(rate, currency), { x: colX.rate, y, size: 10, font, color: ink });
    page.drawText(String(days), { x: colX.days, y, size: 10, font, color: ink });
    page.drawText(formatCurrency(amount, currency), { x: colX.amount, y, size: 10, font, color: ink });
    y -= 18;
  }

  // Totals
  y -= 12;
  page.drawLine({ start: { x: width - margin - 220, y }, end: { x: width - margin, y }, thickness: 0.5, color: muted });
  y -= 18;
  const totRow = (label: string, value: string, isBold = false, isBalance = false) => {
    const f = isBold ? bold : font;
    const c = isBalance ? (balance > 0 ? rgb(0.7, 0.1, 0.1) : rgb(0.05, 0.5, 0.25)) : ink;
    page.drawText(label, { x: width - margin - 220, y, size: 10, font: f, color: muted });
    page.drawText(value, { x: width - margin - f.widthOfTextAtSize(value, 10), y, size: 10, font: f, color: c });
    y -= 18;
  };
  totRow("Total", formatCurrency(decimalToNumber(booking.totalPrice), currency));
  totRow("Amount paid", formatCurrency(paid, currency));
  totRow("Balance due", formatCurrency(balance, currency), true, true);

  // Footer
  page.drawText("Thank you for renting from " + (settings?.businessName ?? "Trident Stores") + ".", {
    x: margin, y: 56, size: 9, font, color: muted,
  });

  const bytes = await pdf.save();
  return new NextResponse(bytes as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="invoice-${booking.id.slice(0, 8)}.pdf"`,
    },
  });
}

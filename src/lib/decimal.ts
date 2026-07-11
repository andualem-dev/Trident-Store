/** Convert Prisma Decimal / number-like values to a plain number. */
export function decimalToNumber(value: { toString(): string } | number | null | undefined) {
  if (value == null) return 0;
  return Number(value);
}

/** Plain JSON-safe item rows for client components (Prisma Decimal → number). */
export function serializeItems<
  T extends {
    id: string;
    name: string;
    category: string | null;
    brand: string | null;
    model: string | null;
    serialNumber: string | null;
    condition: string | null;
    dailyRate: { toString(): string } | number;
    status: string;
    photoUrl: string | null;
    createdAt: Date;
  },
>(items: T[]) {
  return items.map((item) => ({
    ...item,
    dailyRate: decimalToNumber(item.dailyRate),
  }));
}

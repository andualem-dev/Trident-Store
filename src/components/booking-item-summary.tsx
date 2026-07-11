import { prisma } from "@/lib/prisma";

// Lists the gear in a booking with item names. Server component.
export async function BookingItemSummary({ bookingId }: { bookingId: string }) {
  const data = await prisma.bookingItem.findMany({
    where: { bookingId },
    include: { item: { select: { name: true } } },
  });

  if (data.length === 0) {
    return <div className="text-xs text-muted-foreground">No items</div>;
  }

  return (
    <div className="flex flex-wrap gap-1">
      {data.map((row) => {
        const label = row.item?.name ?? "Unknown item";
        return (
          <span key={row.itemId} className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium">
            {label}
          </span>
        );
      })}
    </div>
  );
}

import { ItemStatus } from "@prisma/client";
import { NewRentalForm } from "@/components/bookings/new-rental-form";
import { serializeItems } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";

type Reservation = { itemId: string; startDate: string; endDate: string };

export default async function NewRentalPage({
  searchParams,
}: {
  searchParams: { client?: string };
}) {
  const items = await prisma.item.findMany({
    where: { status: { in: [ItemStatus.available, ItemStatus.rented] } },
    orderBy: { name: "asc" },
  });

  const clients = await prisma.client.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });

  const reservationsRaw = await prisma.bookingItem.findMany({
    where: { isActive: true },
    select: { itemId: true, startDate: true, endDate: true },
  });

  const reservations: Reservation[] = reservationsRaw.map((r) => ({
    itemId: r.itemId,
    startDate: r.startDate.toISOString().slice(0, 10),
    endDate: r.endDate.toISOString().slice(0, 10),
  }));

  const presetClientId =
    searchParams.client && clients.some((c) => c.id === searchParams.client)
      ? searchParams.client
      : null;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">New Rental</h1>
        <p className="text-muted-foreground">
          Customer is here now — pick gear, set days, hand it over. Starts today.
        </p>
      </div>
      <NewRentalForm
        mode="rental"
        items={serializeItems(items)}
        clients={clients}
        reservations={reservations}
        presetClientId={presetClientId}
      />
    </div>
  );
}

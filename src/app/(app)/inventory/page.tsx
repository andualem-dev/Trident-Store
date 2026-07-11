import { InventoryGrid } from "@/components/inventory/inventory-grid";
import { serializeItems } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function InventoryPage() {
  const user = await requireUser();
  const isAdmin = user.role === "admin";

  const items = await prisma.item.findMany({ orderBy: { name: "asc" } });

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Inventory</h1>
        <p className="text-muted-foreground">
          {items.length} items · search by name, brand, or serial
        </p>
      </div>
      <InventoryGrid items={serializeItems(items)} isAdmin={isAdmin} />
    </div>
  );
}

"use client";
import * as React from "react";
import { Search, Plus, Wrench, Pencil, Trash2, Package } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ItemFormDialog } from "./item-form-dialog";
import { deleteItem, toggleMaintenance } from "@/app/(app)/inventory/actions";
import { toast } from "@/hooks/use-toast";
import { cn, formatCurrency } from "@/lib/utils";
import { decimalToNumber } from "@/lib/decimal";
import type { Item } from "@/lib/types";

export function InventoryGrid({ items, isAdmin }: { items: Item[]; isAdmin: boolean }) {
  const [q, setQ] = React.useState("");
  const filtered = React.useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return items;
    return items.filter((i) =>
      [i.name, i.brand, i.model, i.category, i.serialNumber]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(s)
    );
  }, [q, items]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search gear… e.g. canon, lens, RS3"
            className="h-12 pl-10 text-base"
            autoFocus
          />
        </div>
        {isAdmin && (
          <ItemFormDialog
            trigger={
              <Button size="lg">
                <Plus /> Add item
              </Button>
            }
          />
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed py-16 text-muted-foreground">
          <Package className="h-8 w-8" />
          <p>{q ? `No items match “${q}”.` : "No items yet."}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((item) => (
            <ItemCard key={item.id} item={item} isAdmin={isAdmin} />
          ))}
        </div>
      )}
    </div>
  );
}

function ItemCard({ item, isAdmin }: { item: Item; isAdmin: boolean }) {
  const inMaintenance = item.status === "maintenance";
  const badge: Record<
    string,
    { label: string; variant: "success" | "warning" | "secondary" | "destructive" }
  > = {
    available: { label: "Available", variant: "success" },
    rented: { label: "Rented out", variant: "warning" },
    maintenance: { label: "In maintenance", variant: "secondary" },
    retired: { label: "Retired", variant: "destructive" },
  };
  const b = badge[item.status] ?? badge.available;

  return (
    <Card
      className={cn(
        "group p-3",
        inMaintenance && "opacity-55"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <Badge variant={b.variant}>{b.label}</Badge>
        <span className="text-sm font-bold">{formatCurrency(decimalToNumber(item.dailyRate))}/day</span>
      </div>
      <div className="mt-2 truncate font-semibold">{item.name}</div>
      <div className="truncate text-xs text-muted-foreground">
        {item.category || "Uncategorized"}
        {[item.brand, item.model].filter(Boolean).length > 0 &&
          ` · ${[item.brand, item.model].filter(Boolean).join(" ")}`}
      </div>
      {item.serialNumber && (
        <div className="mt-1 text-[11px] text-muted-foreground">#{item.serialNumber}</div>
      )}
      {isAdmin && (
        <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant={inMaintenance ? "secondary" : "outline"}
              size="sm"
              className="min-h-10 flex-1 sm:flex-none"
              onClick={() => runToggle(item.id, inMaintenance)}
            >
              <Wrench /> {inMaintenance ? "End maint." : "Maint."}
            </Button>
            <ItemFormDialog
              item={item}
              trigger={
                <Button variant="outline" size="sm" className="min-h-10 flex-1 sm:flex-none">
                  <Pencil /> Edit
                </Button>
              }
            />
            <Button
              variant="ghost"
              size="sm"
              className="min-h-10 text-destructive"
              onClick={() => runDelete(item)}
            >
              <Trash2 />
            </Button>
          </div>
        )}
    </Card>
  );
}

async function runToggle(id: string, currentlyMaintenance: boolean) {
  const res = await toggleMaintenance(id, currentlyMaintenance);
  if (res.error) toast({ variant: "destructive", title: "Failed", description: res.error });
  else
    toast({
      variant: "success",
      title: currentlyMaintenance ? "Back to available ✓" : "In maintenance ✓",
    });
}

async function runDelete(item: Item) {
  if (!confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
  const res = await deleteItem(item.id);
  if (res.error) toast({ variant: "destructive", title: "Failed", description: res.error });
  else toast({ variant: "success", title: "Item deleted ✓" });
}

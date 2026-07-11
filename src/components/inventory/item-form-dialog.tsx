"use client";
import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { createItem, updateItem } from "@/app/(app)/inventory/actions";
import { Loader2 } from "lucide-react";
import type { Item } from "@/lib/types";

const CONDITIONS = ["new", "excellent", "good", "fair", "poor"];
const STATUSES = [
  { value: "available", label: "Available" },
  { value: "rented", label: "Rented" },
  { value: "maintenance", label: "Maintenance" },
  { value: "retired", label: "Retired" },
];

export function ItemFormDialog({
  item,
  trigger,
}: {
  item?: Item;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{item ? "Edit item" : "Add item"}</DialogTitle>
        </DialogHeader>
        <ItemForm item={item} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ItemForm({ item, onDone }: { item?: Item; onDone: () => void }) {
  const [pending, startTransition] = React.useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = item ? await updateItem(item.id, fd) : await createItem(fd);
      if (res.error) toast({ variant: "destructive", title: "Save failed", description: res.error });
      else {
        toast({ variant: "success", title: item ? "Item updated ✓" : "Item added ✓" });
        onDone();
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name *" full>
          <Input name="name" defaultValue={item?.name} required placeholder="Canon EOS R6 II" />
        </Field>
        <Field label="Category">
          <Input name="category" defaultValue={item?.category ?? ""} placeholder="Camera" />
        </Field>
        <Field label="Brand">
          <Input name="brand" defaultValue={item?.brand ?? ""} placeholder="Canon" />
        </Field>
        <Field label="Model">
          <Input name="model" defaultValue={item?.model ?? ""} placeholder="EOS R6 Mark II" />
        </Field>
        <Field label="Serial number">
          <Input
            name="serial_number"
            defaultValue={item?.serialNumber ?? ""}
            placeholder="CAN-R6II-0001"
          />
        </Field>
        <Field label="Condition">
          <Select name="condition" defaultValue={item?.condition ?? "good"}>
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Daily rate *">
          <Input
            name="daily_rate"
            type="number"
            min="0"
            step="0.01"
            defaultValue={item?.dailyRate != null ? String(item.dailyRate) : "0"}
            required
          />
        </Field>
        <Field label="Status">
          <Select name="status" defaultValue={item?.status ?? "available"}>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} Save
        </Button>
      </DialogFooter>
    </form>
  );
}

function Field({
  label,
  children,
  full,
}: {
  label: string;
  children: React.ReactNode;
  full?: boolean;
}) {
  return (
    <div className={`space-y-2 ${full ? "sm:col-span-2" : ""}`}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}

"use client";
import * as React from "react";
import {
  Search,
  Plus,
  X,
  Check,
  UserPlus,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PinPad } from "@/components/pin-pad";
import { toast } from "@/hooks/use-toast";
import { createBooking, createRental } from "@/app/(app)/bookings/new/actions";
import { createClientRecord } from "@/app/(app)/clients/actions";
import { cn, formatCurrency } from "@/lib/utils";
import { decimalToNumber } from "@/lib/decimal";
import type { Client, Item } from "@/lib/types";

type Reservation = { itemId: string; startDate: string; endDate: string };

function fmt(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseLocal(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, m - 1, day);
}

function addDays(dateStr: string, count: number) {
  const d = parseLocal(dateStr);
  d.setDate(d.getDate() + count);
  return fmt(d);
}

function rentalDays(start: string, end: string) {
  return Math.max(1, Math.round((+parseLocal(end) - +parseLocal(start)) / 86400000));
}

export function NewRentalForm({
  mode,
  items,
  clients,
  reservations,
  presetClientId,
}: {
  mode: "booking" | "rental";
  items: Item[];
  clients: Client[];
  reservations: Reservation[];
  presetClientId: string | null;
}) {
  const today = new Date();
  const todayStr = fmt(today);
  const isRental = mode === "rental";

  const [startDate, setStartDate] = React.useState(todayStr);
  const [endDate, setEndDate] = React.useState(addDays(todayStr, 2));
  const [showPin, setShowPin] = React.useState(false);
  const [clientQ, setClientQ] = React.useState("");
  const [selectedClient, setSelectedClient] = React.useState<Client | null>(
    presetClientId ? clients.find((c) => c.id === presetClientId) ?? null : null
  );
  const [itemQ, setItemQ] = React.useState("");
  const [selectedItems, setSelectedItems] = React.useState<Item[]>([]);
  const [showAddClient, setShowAddClient] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const days = rentalDays(startDate, endDate);
  const total = selectedItems.reduce((s, i) => s + Number(i.dailyRate) * days, 0);

  function handleStartChange(value: string) {
    setStartDate(value);
    if (parseLocal(value) >= parseLocal(endDate)) {
      setEndDate(addDays(value, 1));
    }
  }

  function handleEndChange(value: string) {
    setEndDate(value);
  }

  React.useEffect(() => {
    if (isRental) setStartDate(todayStr);
  }, [isRental, todayStr]);

  // Client-side overlap preview; DB EXCLUDE constraint is the source of truth on submit
  const unavailableIds = React.useMemo(() => {
    const s = parseLocal(startDate);
    const e = parseLocal(endDate);
    const set = new Set<string>();
    for (const r of reservations) {
      const rs = parseLocal(r.startDate);
      const re = parseLocal(r.endDate);
      if (rs < e && s < re) set.add(r.itemId);
    }
    return set;
  }, [reservations, startDate, endDate]);

  const filteredClients = React.useMemo(() => {
    const s = clientQ.trim().toLowerCase();
    if (!s || selectedClient) return [];
    return clients
      .filter((c) =>
        [c.name, c.phone].filter(Boolean).join(" ").toLowerCase().includes(s)
      )
      .slice(0, 6);
  }, [clientQ, clients, selectedClient]);

  const filteredItems = React.useMemo(() => {
    const s = itemQ.trim().toLowerCase();
    const base = items.filter((i) => !selectedItems.some((si) => si.id === i.id));
    if (!s) return base.slice(0, 24);
    return base.filter((i) =>
      [i.name, i.brand, i.model, i.category, i.serialNumber]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(s)
    );
  }, [itemQ, items, selectedItems]);

  function addItem(i: Item) {
    if (unavailableIds.has(i.id)) {
      toast({
        variant: "destructive",
        title: "Already booked",
        description: `${i.name} is booked for those dates.`,
      });
      return;
    }
    setSelectedItems((prev) => [...prev, i]);
    setItemQ("");
  }

  function removeItem(id: string) {
    setSelectedItems((prev) => prev.filter((i) => i.id !== id));
  }

  function submit() {
    if (!selectedClient) {
      toast({ variant: "destructive", title: "Pick a client" });
      return;
    }
    if (!selectedItems.length) {
      toast({ variant: "destructive", title: "Add at least one item" });
      return;
    }
    if (parseLocal(endDate) < parseLocal(startDate)) {
      toast({ variant: "destructive", title: "End date must be on or after start date" });
      return;
    }
    setShowPin(true);
  }

  function confirmWithPin(_user: { id: string; name: string }, pin: string) {
    if (!selectedClient) return;
    startTransition(async () => {
      const payload = {
        clientId: selectedClient.id,
        startDate,
        endDate,
        pin,
        items: selectedItems.map((i) => ({
          itemId: i.id,
          dailyRate: Number(i.dailyRate),
        })),
      };
      const res = isRental ? await createRental(payload) : await createBooking(payload);
      if (res?.error) {
        toast({
          variant: "destructive",
          title: isRental ? "Could not start rental" : "Could not create booking",
          description: res.error,
        });
        setShowPin(false);
      }
    });
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <div className="space-y-5">
        {/* Client — search or add inline (name + phone) */}
        <section className="rounded-xl border bg-card p-4">
          <Label className="mb-2 block">Client</Label>
          {selectedClient ? (
            <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2">
              <div>
                <div className="font-semibold">{selectedClient.name}</div>
                <div className="text-sm text-muted-foreground">{selectedClient.phone}</div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedClient(null);
                  setClientQ("");
                }}
              >
                <X /> Change
              </Button>
            </div>
          ) : showAddClient ? (
            <AddClientInline
              initialName={clientQ}
              onCancel={() => setShowAddClient(false)}
              onCreated={(c) => {
                setSelectedClient(c);
                setShowAddClient(false);
                toast({ variant: "success", title: "Client added ✓" });
              }}
            />
          ) : (
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={clientQ}
                onChange={(e) => setClientQ(e.target.value)}
                placeholder="Search by name or phone…"
                className="h-12 pl-10 text-base"
                autoFocus
              />
              {clientQ && (
                <button
                  type="button"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-sm font-medium text-primary"
                  onClick={() => setShowAddClient(true)}
                >
                  <span className="inline-flex items-center gap-1">
                    <UserPlus className="h-4 w-4" /> Add new
                  </span>
                </button>
              )}
              {filteredClients.length > 0 && (
                <div className="mt-2 divide-y rounded-lg border">
                  {filteredClients.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-muted"
                      onClick={() => {
                        setSelectedClient(c);
                        setClientQ("");
                      }}
                    >
                      <div>
                        <div className="font-medium">{c.name}</div>
                        <div className="text-sm text-muted-foreground">{c.phone}</div>
                      </div>
                      <Check className="h-4 w-4 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              )}
              {clientQ && filteredClients.length === 0 && (
                <div className="mt-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                  No match.{" "}
                  <button
                    type="button"
                    className="font-medium text-primary"
                    onClick={() => setShowAddClient(true)}
                  >
                    Add “{clientQ}” as a new client
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Dates */}
        <section className="rounded-xl border bg-card p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="start">Start date</Label>
              <Input
                id="start"
                type="date"
                value={startDate}
                min={isRental ? todayStr : todayStr}
                readOnly={isRental}
                disabled={isRental}
                onChange={(e) => handleStartChange(e.target.value)}
                className="h-12 text-base"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="end">End date (return day)</Label>
              <Input
                id="end"
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => handleEndChange(e.target.value)}
                className="h-12 text-base"
              />
            </div>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {days} day{days > 1 ? "s" : ""} × daily rate · live total updates as you add gear
          </p>
        </section>

        {/* Items — search + tap to add */}
        <section className="rounded-xl border bg-card p-4">
          <Label className="mb-2 block">Add gear</Label>
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={itemQ}
              onChange={(e) => setItemQ(e.target.value)}
              placeholder="Search gear… tap to add"
              className="h-12 pl-10 text-base"
            />
          </div>
          {filteredItems.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No items match.</p>
          ) : (
            <div className="space-y-2">
              {filteredItems.map((i) => {
                const booked = unavailableIds.has(i.id);
                return (
                  <button
                    key={i.id}
                    type="button"
                    disabled={booked}
                    onClick={() => addItem(i)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-all",
                      booked
                        ? "cursor-not-allowed opacity-50"
                        : "hover:border-primary hover:bg-muted/50"
                    )}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium">{i.name}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {[i.brand, i.model, i.category].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-semibold">
                        {formatCurrency(decimalToNumber(i.dailyRate))}/day
                      </span>
                      {booked ? (
                        <Badge variant="secondary">Booked</Badge>
                      ) : (
                        <Badge variant="success">
                          <Plus className="mr-1 h-3 w-3" />
                          Add
                        </Badge>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Summary + confirm */}
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className="rounded-xl border bg-card p-4">
          <h2 className="mb-3 font-semibold">Summary</h2>
          <div className="space-y-2 text-sm">
            <Row
              label="Client"
              value={
                selectedClient ? (
                  selectedClient.name
                ) : (
                  <span className="text-muted-foreground">Not selected</span>
                )
              }
            />
            <Row label="Dates" value={`${startDate} → ${endDate}`} />
            <Row label="Days" value={String(days)} />
            <Row label="Items" value={String(selectedItems.length)} />
          </div>

          <div className="my-3 h-px bg-border" />

          {selectedItems.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Tap gear on the left to add it.
            </p>
          ) : (
            <div className="space-y-2">
              {selectedItems.map((i) => (
                <div key={i.id} className="flex items-center gap-2 rounded-md border p-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{i.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatCurrency(decimalToNumber(i.dailyRate))} × {days} ={" "}
                      {formatCurrency(Number(i.dailyRate) * days)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(i.id)}
                    className="rounded p-1 text-muted-foreground hover:text-destructive"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="my-3 h-px bg-border" />

          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Total</span>
            <span className="text-2xl font-bold">{formatCurrency(total)}</span>
          </div>

          <Button
            size="xl"
            className="mt-4 w-full"
            disabled={pending || !selectedClient || selectedItems.length === 0}
            onClick={submit}
          >
            {pending ? <Loader2 className="animate-spin" /> : <ArrowRight />}
            {isRental ? "Confirm Rental" : "Confirm Booking"}
          </Button>
        </div>
      </aside>

      <Dialog open={showPin} onOpenChange={setShowPin}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Staff PIN</DialogTitle>
          </DialogHeader>
          <PinPad
            title="Enter your PIN"
            subtitle="Confirm who is handing over the gear."
            onCancel={() => setShowPin(false)}
            onSuccess={confirmWithPin}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function AddClientInline({
  initialName,
  onCancel,
  onCreated,
}: {
  initialName?: string;
  onCancel: () => void;
  onCreated: (c: Client) => void;
}) {
  const [pending, startTransition] = React.useTransition();
  const looksLikePhone = /^\+?\d[\d\s-]{5,}$/.test((initialName || "").trim());

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await createClientRecord(fd);
      if (res.error || !res.id) {
        toast({
          variant: "destructive",
          title: "Could not add client",
          description: res.error,
        });
      } else {
        onCreated({
          id: res.id,
          name: String(fd.get("name") || ""),
          phone: String(fd.get("phone") || ""),
          email: null,
          address: null,
          isActive: true,
          createdAt: new Date(),
        });
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-2 rounded-lg border bg-muted/30 p-3">
      <p className="text-xs text-muted-foreground">Name + phone only — stays on this screen.</p>
      <Input
        name="name"
        required
        placeholder="Name"
        className="h-11"
        defaultValue={looksLikePhone ? "" : initialName || ""}
        autoFocus={!looksLikePhone}
      />
      <Input
        name="phone"
        required
        placeholder="Phone"
        className="h-11"
        defaultValue={looksLikePhone ? initialName || "" : ""}
        autoFocus={looksLikePhone}
      />
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          Add client
        </Button>
      </div>
    </form>
  );
}

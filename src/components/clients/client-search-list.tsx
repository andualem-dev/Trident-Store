"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Phone, Pencil, UserX, UserCheck, Users, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PinPad } from "@/components/pin-pad";
import { ClientFormDialog } from "./client-form-dialog";
import { setClientActive } from "@/app/(app)/clients/actions";
import { toast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/utils";
import type { Client } from "@/lib/types";

type ClientRow = Client & { isActive?: boolean };
type PendingAction = { client: ClientRow; nextActive: boolean };

export function ClientSearchList({
  clients,
  outstandingByClient,
  isAdmin,
}: {
  clients: ClientRow[];
  outstandingByClient: Record<string, number>;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [pinAction, setPinAction] = React.useState<PendingAction | null>(null);
  const pendingRef = React.useRef<PendingAction | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const filtered = React.useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return clients;
    return clients.filter((c) =>
      [c.name, c.phone].filter(Boolean).join(" ").toLowerCase().includes(s)
    );
  }, [q, clients]);

  const active = filtered.filter((c) => c.isActive !== false);
  const inactive = filtered.filter((c) => c.isActive === false);

  async function runToggle(action: PendingAction, pin?: string) {
    setBusyId(action.client.id);
    try {
      const res = await setClientActive(action.client.id, action.nextActive, pin);
      if (res.error) {
        toast({ variant: "destructive", title: "Failed", description: res.error });
        return;
      }
      toast({
        variant: "success",
        title: action.nextActive ? "Client reactivated ✓" : "Client deactivated ✓",
      });
      pendingRef.current = null;
      setPinAction(null);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  function requestToggle(c: ClientRow, currentlyActive: boolean) {
    const action: PendingAction = { client: c, nextActive: !currentlyActive };
    pendingRef.current = action;

    // Admin session: one tap, no confirm dialog (history is kept)
    if (isAdmin) {
      void runToggle(action);
      return;
    }
    setPinAction(action);
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name or phone…"
          className="h-12 pl-10 text-base"
          autoFocus
        />
      </div>

      {!isAdmin && (
        <p className="text-sm text-muted-foreground">
          Deactivate requires an admin PIN. Open Settings first, or tap the icon and enter PIN.
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed py-16 text-muted-foreground">
          <Users className="h-8 w-8" />
          <p>{q ? `No clients match “${q}”.` : "No clients yet."}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {active.length > 0 && (
            <div className="divide-y rounded-xl border bg-card">
              {active.map((c) => (
                <ClientRowItem
                  key={c.id}
                  client={c}
                  owed={outstandingByClient[c.id] || 0}
                  isAdmin={isAdmin}
                  busy={busyId === c.id}
                  onToggle={requestToggle}
                />
              ))}
            </div>
          )}
          {inactive.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Inactive
              </p>
              <div className="divide-y rounded-xl border bg-card opacity-75">
                {inactive.map((c) => (
                  <ClientRowItem
                    key={c.id}
                    client={c}
                    owed={outstandingByClient[c.id] || 0}
                    isAdmin={isAdmin}
                    busy={busyId === c.id}
                    onToggle={requestToggle}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <Dialog
        open={pinAction !== null}
        onOpenChange={(open) => {
          if (!open && !busyId) {
            setPinAction(null);
            pendingRef.current = null;
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {pinAction?.nextActive ? "Reactivate client" : "Deactivate client"}
            </DialogTitle>
          </DialogHeader>
          <PinPad
            title="Admin PIN"
            subtitle={
              pinAction
                ? `${pinAction.nextActive ? "Reactivate" : "Deactivate"} ${pinAction.client.name}.`
                : undefined
            }
            requireRole="admin"
            onCancel={() => {
              setPinAction(null);
              pendingRef.current = null;
            }}
            onSuccess={(_user, pin) => {
              const pending = pendingRef.current;
              if (!pending) return;
              void runToggle(pending, pin);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ClientRowItem({
  client: c,
  owed,
  isAdmin,
  busy,
  onToggle,
}: {
  client: ClientRow;
  owed: number;
  isAdmin: boolean;
  busy: boolean;
  onToggle: (c: ClientRow, isActive: boolean) => void;
}) {
  const isActive = c.isActive !== false;

  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-center">
      <Link
        href={`/clients/${c.id}`}
        className={`min-w-0 flex-1 hover:underline ${!isActive ? "text-muted-foreground" : ""}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{c.name}</span>
          {!isActive && <Badge variant="outline">Inactive</Badge>}
        </div>
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <Phone className="h-3.5 w-3.5" />
          {c.phone}
        </div>
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        {owed > 0 ? (
          <Badge variant="destructive">Owes {formatCurrency(owed)}</Badge>
        ) : (
          <Badge variant="success">Settled</Badge>
        )}
        {isAdmin && (
          <ClientFormDialog
            client={c}
            trigger={
              <Button variant="outline" size="sm" className="min-h-10" disabled={!isActive || busy}>
                <Pencil /> Edit
              </Button>
            }
          />
        )}
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          className={`min-h-10 min-w-10 ${isActive ? "text-destructive" : "text-emerald-700"}`}
          title={isActive ? "Deactivate (keeps history)" : "Reactivate"}
          onClick={() => onToggle(c, isActive)}
        >
          {busy ? <Loader2 className="animate-spin" /> : isActive ? <UserX /> : <UserCheck />}
        </Button>
      </div>
    </div>
  );
}

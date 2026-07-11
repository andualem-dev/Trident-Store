"use client";
import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { createClientRecord, updateClient } from "@/app/(app)/clients/actions";
import { Loader2 } from "lucide-react";
import type { Client } from "@/lib/types";

export function ClientFormDialog({
  client,
  trigger,
  onCreated,
}: {
  client?: Client;
  trigger: React.ReactNode;
  onCreated?: (id?: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{client ? "Edit client" : "New client"}</DialogTitle>
        </DialogHeader>
        <ClientForm
          client={client}
          onDone={(id) => {
            setOpen(false);
            onCreated?.(id);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function ClientForm({
  client,
  onDone,
}: {
  client?: Client;
  onDone: (id?: string) => void;
}) {
  const [pending, startTransition] = React.useTransition();
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      if (client) {
        const res = await updateClient(client.id, fd);
        if (res.error) toast({ variant: "destructive", title: "Save failed", description: res.error });
        else { toast({ variant: "success", title: "Client updated ✓" }); onDone(); }
      } else {
        const res = await createClientRecord(fd);
        if (res.error) toast({ variant: "destructive", title: "Save failed", description: res.error });
        else { toast({ variant: "success", title: "Client added ✓" }); onDone(res.id); }
      }
    });
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Name *</Label>
        <Input id="name" name="name" defaultValue={client?.name} required placeholder="Abrham Tesfaye" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="phone">Phone *</Label>
        <Input id="phone" name="phone" defaultValue={client?.phone} required placeholder="+2519..." />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email (optional)</Label>
        <Input id="email" name="email" type="email" defaultValue={client?.email ?? ""} placeholder="client@example.com" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="address">Address (optional)</Label>
        <Input id="address" name="address" defaultValue={client?.address ?? ""} placeholder="Bole, Addis Ababa" />
      </div>
      <DialogFooter>
        <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
        <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save</Button>
      </DialogFooter>
    </form>
  );
}

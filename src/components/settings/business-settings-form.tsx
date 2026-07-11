"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { saveBusinessSettings } from "@/app/(app)/settings/actions";

type BusinessSettings = {
  businessName: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  logoUrl: string | null;
};

export function BusinessSettingsForm({ settings }: { settings: BusinessSettings }) {
  const [pending, startTransition] = React.useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await saveBusinessSettings(fd);
      if (res.error) {
        toast({ variant: "destructive", title: "Save failed", description: res.error });
      } else {
        toast({ variant: "success", title: "Business info saved ✓" });
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Business info</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="business_name">Business name</Label>
            <Input
              id="business_name"
              name="business_name"
              defaultValue={settings.businessName}
              required
              placeholder="Trident Stores"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="address">Address</Label>
            <Input
              id="address"
              name="address"
              defaultValue={settings.address ?? ""}
              placeholder="Bole, Addis Ababa"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                name="phone"
                type="tel"
                defaultValue={settings.phone ?? ""}
                placeholder="+251900000000"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                defaultValue={settings.email ?? ""}
                placeholder="hello@tridentstores.com"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="logo_url">Logo URL</Label>
            <Input
              id="logo_url"
              name="logo_url"
              type="url"
              defaultValue={settings.logoUrl ?? ""}
              placeholder="https://… or /uploads/logo.png"
            />
            <p className="text-xs text-muted-foreground">Used on invoices and receipts.</p>
          </div>
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} Save business info
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

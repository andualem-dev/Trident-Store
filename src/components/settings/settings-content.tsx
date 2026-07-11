"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { BusinessSettingsForm } from "@/components/settings/business-settings-form";
import { SettingsStaffPanel } from "@/components/settings/settings-staff-panel";
import { getBusinessSettings } from "@/app/(app)/settings/actions";
import type { PinUser } from "@/lib/pin";

type BusinessSettings = {
  businessName: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  logoUrl: string | null;
};

export function SettingsContent({ admin }: { admin: PinUser }) {
  const [business, setBusiness] = React.useState<BusinessSettings | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    void getBusinessSettings()
      .then(setBusiness)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load settings"));
  }, []);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Signed in as {admin.name} · business info and staff accounts
        </p>
      </div>

      {business === null && !error && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </p>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {business && <BusinessSettingsForm settings={business} />}
      <SettingsStaffPanel admin={admin} />
    </div>
  );
}

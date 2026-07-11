"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AddStaffDialog } from "@/components/settings/add-staff-dialog";
import { StaffRow } from "@/components/settings/staff-row";
import { listStaff } from "@/app/(app)/settings/actions";
import type { PinUser } from "@/lib/pin";

type Staff = {
  id: string;
  name: string;
  phone: string | null;
  role: "admin" | "staff";
  isActive: boolean;
};

export function SettingsStaffPanel({ admin }: { admin: PinUser }) {
  const [staff, setStaff] = React.useState<Staff[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const reload = React.useCallback(async () => {
    try {
      const rows = await listStaff();
      setStaff(rows);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load staff");
    }
  }, []);

  React.useEffect(() => {
    void reload();
  }, [reload]);

  const active = staff?.filter((s) => s.isActive) ?? [];
  const inactive = staff?.filter((s) => !s.isActive) ?? [];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Staff accounts</CardTitle>
        <AddStaffDialog onCreated={reload} />
      </CardHeader>
      <CardContent className="space-y-4">
        {staff === null && (
          <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading staff…
          </p>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}

        {active.length > 0 && (
          <div className="space-y-2">
            {active.map((s) => (
              <StaffRow
                key={s.id}
                staff={s}
                currentUserId={admin.id}
                onChanged={reload}
              />
            ))}
          </div>
        )}

        {inactive.length > 0 && (
          <div className="space-y-2 border-t pt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Inactive
            </p>
            {inactive.map((s) => (
              <StaffRow
                key={s.id}
                staff={s}
                currentUserId={admin.id}
                onChanged={reload}
              />
            ))}
          </div>
        )}

        {staff?.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">No staff yet.</p>
        )}
      </CardContent>
    </Card>
  );
}

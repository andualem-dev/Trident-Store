"use client";

import * as React from "react";
import { PinPad } from "@/components/pin-pad";
import type { PinUser } from "@/lib/pin";

type PinGateProps = {
  requireRole?: "admin";
  title?: string;
  subtitle?: string;
  children: (user: PinUser) => React.ReactNode;
};

export function PinGate({ requireRole, title, subtitle, children }: PinGateProps) {
  const [user, setUser] = React.useState<PinUser | null>(null);

  if (!user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <PinPad
          title={title ?? (requireRole === "admin" ? "Admin PIN" : "Enter PIN")}
          subtitle={subtitle ?? (requireRole === "admin" ? "Admin access required to open Settings." : undefined)}
          requireRole={requireRole}
          onSuccess={(user) => setUser(user)}
        />
      </div>
    );
  }

  return <>{children(user)}</>;
}

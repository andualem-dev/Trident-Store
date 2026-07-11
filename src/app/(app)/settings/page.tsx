"use client";

import { PinGate } from "@/components/pin-gate";
import { SettingsContent } from "@/components/settings/settings-content";

export default function SettingsPage() {
  return (
    <PinGate
      requireRole="admin"
      title="Admin PIN"
      subtitle="Enter an admin PIN to manage Settings. Staff PINs are not accepted."
    >
      {(admin) => <SettingsContent admin={admin} />}
    </PinGate>
  );
}

"use client";

import * as React from "react";
import { Delete, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { PinUser } from "@/lib/pin";

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

type PinPadProps = {
  title?: string;
  subtitle?: string;
  requireRole?: "admin";
  onSuccess: (user: PinUser, pin: string) => void;
  onCancel?: () => void;
};

export function PinPad({
  title = "Enter PIN",
  subtitle,
  requireRole,
  onSuccess,
  onCancel,
}: PinPadProps) {
  const [digits, setDigits] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const [failedAttempts, setFailedAttempts] = React.useState(0);
  const [lockedUntil, setLockedUntil] = React.useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = React.useState(0);

  const locked = lockedUntil !== null && Date.now() < lockedUntil;

  React.useEffect(() => {
    if (!lockedUntil) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        setLockedUntil(null);
        setFailedAttempts(0);
        setError(null);
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [lockedUntil]);

  const submitPin = React.useCallback(
    async (pin: string) => {
      setPending(true);
      setError(null);
      try {
        const res = await fetch("/api/pin/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin, requireRole }),
        });
        const data = await res.json();
        if (!res.ok) {
          const next = failedAttempts + 1;
          setFailedAttempts(next);
          if (next >= MAX_ATTEMPTS) {
            setLockedUntil(Date.now() + LOCKOUT_MS);
            setError(`Too many attempts. Try again in ${LOCKOUT_MS / 1000}s.`);
          } else {
            setError(data.error ?? "PIN not recognized");
          }
          setDigits("");
          return;
        }
        setFailedAttempts(0);
        onSuccess(data.user as PinUser, pin);
      } catch {
        setError("Could not verify PIN");
        setDigits("");
      } finally {
        setPending(false);
      }
    },
    [failedAttempts, onSuccess, requireRole]
  );

  function press(key: string) {
    if (locked || pending) return;
    if (key === "clear") {
      setDigits("");
      setError(null);
      return;
    }
    if (key === "back") {
      setDigits((d) => d.slice(0, -1));
      setError(null);
      return;
    }
    if (digits.length >= 4) return;
    const next = digits + key;
    setDigits(next);
    setError(null);
    if (next.length === 4) void submitPin(next);
  }

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"];

  return (
    <div className="mx-auto w-full max-w-sm space-y-6">
      <div className="text-center">
        <h2 className="text-xl font-semibold">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>

      <div className="flex justify-center gap-2 sm:gap-3" aria-live="polite">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className={cn(
              "flex h-12 w-12 items-center justify-center rounded-xl border-2 text-2xl font-semibold sm:h-14 sm:w-14",
              digits.length > i ? "border-primary bg-primary/5" : "border-muted bg-muted/30"
            )}
          >
            {digits.length > i ? "•" : ""}
          </div>
        ))}
      </div>

      {locked ? (
        <p className="text-center text-sm font-medium text-destructive">
          Locked — try again in {secondsLeft}s
        </p>
      ) : error ? (
        <p className="text-center text-sm font-medium text-destructive">{error}</p>
      ) : pending ? (
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Verifying…
        </p>
      ) : (
        <p className="text-center text-sm text-muted-foreground">Enter your 4-digit PIN</p>
      )}

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {keys.map((key) => (
          <Button
            key={key}
            type="button"
            variant={key === "clear" || key === "back" ? "outline" : "secondary"}
            className="h-14 text-xl font-semibold sm:h-16"
            disabled={locked || pending}
            onClick={() => press(key)}
          >
            {key === "back" ? <Delete className="h-6 w-6" /> : key === "clear" ? "C" : key}
          </Button>
        ))}
      </div>

      {onCancel && (
        <div className="text-center">
          <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}

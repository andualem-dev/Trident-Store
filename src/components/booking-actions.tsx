"use client";
import * as React from "react";
import { useTransition } from "react";
import {
  LogIn,
  LogOut,
  Undo2,
  Ban,
  Loader2,
  Banknote,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { PinPad } from "@/components/pin-pad";
import { toast } from "@/hooks/use-toast";
import {
  checkOut,
  checkIn,
  undoCheckOut,
  undoCheckIn,
  cancelBooking,
  addPayment,
} from "@/app/(app)/bookings/actions";
import { formatCurrency } from "@/lib/utils";
import type { BookingStatus } from "@/lib/types";

type PinAction = "check-out" | "check-in" | null;

export function CheckOutInActions({
  bookingId,
  status,
}: {
  bookingId: string;
  status: BookingStatus;
}) {
  const [pending, startTransition] = useTransition();
  const [pinAction, setPinAction] = React.useState<PinAction>(null);

  function runCheckOut(pin: string) {
    setPinAction(null);
    startTransition(async () => {
      const res = await checkOut(bookingId, pin);
      if (res.error) {
        toast({ variant: "destructive", title: "Check out failed", description: res.error });
        return;
      }
      const t = toast({
        variant: "success",
        title: "Checked out ✓",
        action: (
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-white/40 px-2 py-1 text-xs font-medium hover:bg-white/10"
            onClick={() => {
              t.dismiss();
              startTransition(async () => {
                const undo = await undoCheckOut(bookingId);
                if (undo.error) {
                  toast({
                    variant: "destructive",
                    title: "Undo failed",
                    description: undo.error,
                  });
                } else {
                  toast({ title: "Check out undone" });
                }
              });
            }}
          >
            <Undo2 className="h-3.5 w-3.5" /> Undo
          </button>
        ),
      });
    });
  }

  function runCheckIn(pin: string) {
    setPinAction(null);
    startTransition(async () => {
      const res = await checkIn(bookingId, pin);
      if (res.error) {
        toast({ variant: "destructive", title: "Check in failed", description: res.error });
        return;
      }
      const t = toast({
        variant: "success",
        title: "Checked in ✓",
        action: (
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-white/40 px-2 py-1 text-xs font-medium hover:bg-white/10"
            onClick={() => {
              t.dismiss();
              startTransition(async () => {
                const undo = await undoCheckIn(bookingId);
                if (undo.error) {
                  toast({
                    variant: "destructive",
                    title: "Undo failed",
                    description: undo.error,
                  });
                } else {
                  toast({ title: "Check in undone" });
                }
              });
            }}
          >
            <Undo2 className="h-3.5 w-3.5" /> Undo
          </button>
        ),
      });
    });
  }

  function runCancel() {
    startTransition(async () => {
      const res = await cancelBooking(bookingId);
      if (res.error) {
        toast({ variant: "destructive", title: "Cancel failed", description: res.error });
      } else {
        toast({ title: "Booking cancelled" });
      }
    });
  }

  if (status === "returned" || status === "cancelled") {
    return null;
  }

  return (
    <>
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
        {status === "booked" && (
          <>
            <Button
              size="xl"
              variant="success"
              className="w-full sm:w-auto"
              disabled={pending}
              onClick={() => setPinAction("check-out")}
            >
              {pending ? <Loader2 className="animate-spin" /> : <LogOut />}
              Check Out
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="w-full sm:w-auto"
              disabled={pending}
              onClick={runCancel}
            >
              <Ban /> Cancel
            </Button>
          </>
        )}
        {(status === "checked_out" || status === "overdue") && (
          <Button
            size="xl"
            className="w-full sm:w-auto"
            disabled={pending}
            onClick={() => setPinAction("check-in")}
          >
            {pending ? <Loader2 className="animate-spin" /> : <LogIn />}
            Check In
          </Button>
        )}
      </div>

      <Dialog open={pinAction !== null} onOpenChange={(open) => !open && setPinAction(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {pinAction === "check-out" ? "Check out gear" : "Check in gear"}
            </DialogTitle>
          </DialogHeader>
          <PinPad
            title="Enter your PIN"
            subtitle={
              pinAction === "check-out"
                ? "Confirm who is handing gear to the client."
                : "Confirm who is receiving the returned gear."
            }
            onCancel={() => setPinAction(null)}
            onSuccess={(_user, pin) => {
              if (pinAction === "check-out") runCheckOut(pin);
              else if (pinAction === "check-in") runCheckIn(pin);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AddPaymentButton({
  bookingId,
  total,
  paid,
  balance,
  disabled,
}: {
  bookingId: string;
  total: number;
  paid: number;
  balance: number;
  disabled?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [step, setStep] = React.useState<"form" | "pin">("form");
  const [amount, setAmount] = React.useState(balance > 0 ? String(balance) : "");
  const [method, setMethod] = React.useState("cash");
  const [pending, startTransition] = useTransition();

  const parsedAmount = Math.max(0, Number(amount) || 0);
  const afterPaid = paid + parsedAmount;
  const afterBalance = Math.max(0, total - afterPaid);

  React.useEffect(() => {
    if (open) {
      setStep("form");
      setAmount(balance > 0 ? String(balance) : "");
      setMethod("cash");
    }
  }, [open, balance]);

  function submitForm(e: React.FormEvent) {
    e.preventDefault();
    if (!parsedAmount || parsedAmount <= 0) {
      toast({ variant: "destructive", title: "Enter a valid amount" });
      return;
    }
    if (parsedAmount > balance + 0.001) {
      toast({
        variant: "destructive",
        title: "Amount too high",
        description: `Balance due is ${formatCurrency(balance)}`,
      });
      return;
    }
    setStep("pin");
  }

  function confirmWithPin(pin: string) {
    startTransition(async () => {
      const res = await addPayment({
        bookingId,
        amount: parsedAmount,
        method,
        pin,
      });
      if (res.error) {
        toast({ variant: "destructive", title: "Payment failed", description: res.error });
        setStep("form");
        return;
      }
      toast({ variant: "success", title: "Payment recorded ✓" });
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="xl" variant="secondary" className="w-full sm:w-auto" disabled={disabled}>
          <Banknote /> Add Payment
        </Button>
      </DialogTrigger>
      <DialogContent className={step === "pin" ? "sm:max-w-md" : undefined}>
        {step === "form" ? (
          <>
            <DialogHeader>
              <DialogTitle>Record payment</DialogTitle>
              <DialogDescription>
                Partial payments are supported — enter any amount up to the balance due.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submitForm} className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Amount paid</span>
                  <span className="font-medium text-emerald-700">
                    {formatCurrency(paid)}
                    {parsedAmount > 0 && (
                      <span className="text-foreground"> → {formatCurrency(afterPaid)}</span>
                    )}
                  </span>
                </div>
                <div className="mt-1 flex justify-between">
                  <span className="text-muted-foreground">Balance due</span>
                  <span
                    className={`font-bold ${afterBalance > 0 ? "text-destructive" : "text-emerald-700"}`}
                  >
                    {formatCurrency(balance)}
                    {parsedAmount > 0 && (
                      <span> → {formatCurrency(afterBalance)}</span>
                    )}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">Amount</Label>
                <Input
                  id="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  max={balance > 0 ? balance : undefined}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="h-12 text-base"
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="method">Method</Label>
                <Select
                  id="method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="h-12"
                >
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank transfer</option>
                </Select>
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                </DialogClose>
                <Button type="submit" size="lg" disabled={pending || balance <= 0}>
                  Continue
                </Button>
              </DialogFooter>
            </form>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Confirm payment</DialogTitle>
              <DialogDescription>
                Recording {formatCurrency(parsedAmount)} via{" "}
                {method === "bank_transfer" ? "bank transfer" : "cash"}.
              </DialogDescription>
            </DialogHeader>
            <PinPad
              title="Enter your PIN"
              subtitle="Confirm who is recording this payment."
              onCancel={() => setStep("form")}
              onSuccess={(_user, pin) => confirmWithPin(pin)}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

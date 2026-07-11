"use client";
import { useState, useTransition } from "react";
import { Pencil, Loader2, UserX, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { toggleStaffActive, updateStaff, updateStaffRole } from "@/app/(app)/settings/actions";

export function StaffRow({
  staff,
  currentUserId,
  onChanged,
}: {
  staff: {
    id: string;
    name: string;
    phone: string | null;
    role: "admin" | "staff";
    isActive: boolean;
  };
  currentUserId: string;
  onChanged?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [editOpen, setEditOpen] = useState(false);
  const isSelf = staff.id === currentUserId;

  return (
    <>
      <div
        className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 ${!staff.isActive ? "opacity-60" : ""}`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{staff.name}</span>
            {isSelf && <Badge variant="secondary">you</Badge>}
            {!staff.isActive && <Badge variant="outline">Inactive</Badge>}
          </div>
          <div className="text-sm text-muted-foreground">{staff.phone ?? "No phone"}</div>
        </div>
        <Select
          value={staff.role}
          disabled={!staff.isActive || isSelf || pending}
          onChange={(e) =>
            startTransition(async () => {
              const res = await updateStaffRole(staff.id, e.target.value as "admin" | "staff");
              if (res.error) toast({ variant: "destructive", title: "Failed", description: res.error });
              else {
                toast({ variant: "success", title: "Role updated ✓" });
                onChanged?.();
              }
            })
          }
          className="h-9 w-32"
        >
          <option value="staff">Staff</option>
          <option value="admin">Admin</option>
        </Select>
        <Button variant="ghost" size="icon" disabled={pending} onClick={() => setEditOpen(true)}>
          <Pencil className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          disabled={isSelf || pending}
          className={staff.isActive ? "text-destructive" : "text-emerald-700"}
          title={staff.isActive ? "Deactivate" : "Reactivate"}
          onClick={() => {
            const action = staff.isActive ? "deactivate" : "reactivate";
            if (!confirm(`${action === "deactivate" ? "Deactivate" : "Reactivate"} ${staff.name}?`)) return;
            startTransition(async () => {
              const res = await toggleStaffActive(staff.id, currentUserId, !staff.isActive);
              if (res.error) toast({ variant: "destructive", title: "Failed", description: res.error });
              else {
                toast({
                  variant: "success",
                  title: staff.isActive ? "Staff deactivated ✓" : "Staff reactivated ✓",
                });
                onChanged?.();
              }
            });
          }}
        >
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : staff.isActive ? (
            <UserX className="h-4 w-4" />
          ) : (
            <UserCheck className="h-4 w-4" />
          )}
        </Button>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{isSelf ? "Edit your profile" : "Edit staff"}</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              fd.set("id", staff.id);
              startTransition(async () => {
                const res = await updateStaff(fd);
                if (res.error) toast({ variant: "destructive", title: "Failed", description: res.error });
                else {
                  toast({ variant: "success", title: isSelf ? "Your PIN updated ✓" : "Staff updated ✓" });
                  setEditOpen(false);
                  onChanged?.();
                }
              });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor={`name-${staff.id}`}>Name</Label>
              <Input id={`name-${staff.id}`} name="name" defaultValue={staff.name} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`phone-${staff.id}`}>Phone</Label>
              <Input
                id={`phone-${staff.id}`}
                name="phone"
                type="tel"
                defaultValue={staff.phone ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`pin-${staff.id}`}>
                {isSelf ? "New PIN" : "New PIN (optional)"}
              </Label>
              <Input
                id={`pin-${staff.id}`}
                name="pin"
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
                required={isSelf}
                placeholder={isSelf ? "Enter new 4-digit PIN" : "Leave blank to keep current"}
                className="tracking-[0.5em]"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`role-${staff.id}`}>Role</Label>
              <Select id={`role-${staff.id}`} name="role" defaultValue={staff.role} disabled={isSelf}>
                <option value="staff">Staff</option>
                <option value="admin">Admin</option>
              </Select>
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" disabled={pending}>
                {pending && <Loader2 className="animate-spin" />} Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

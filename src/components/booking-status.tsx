import { Badge } from "@/components/ui/badge";
import type { BookingStatus } from "@/lib/types";

export function statusBadge(status: BookingStatus) {
  const map: Record<BookingStatus, { label: string; variant: "default" | "secondary" | "destructive" | "success" | "warning" | "info" }> = {
    booked: { label: "Booked", variant: "info" },
    checked_out: { label: "Checked out", variant: "warning" },
    returned: { label: "Returned", variant: "success" },
    overdue: { label: "Overdue", variant: "destructive" },
    cancelled: { label: "Cancelled", variant: "secondary" },
  };
  const { label, variant } = map[status];
  return <Badge variant={variant}>{label}</Badge>;
}

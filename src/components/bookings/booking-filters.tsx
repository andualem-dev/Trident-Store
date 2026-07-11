"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { BookingStatus } from "@/lib/types";

const ALL_STATUSES: { value: BookingStatus | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "booked", label: "Booked" },
  { value: "checked_out", label: "Checked out" },
  { value: "overdue", label: "Overdue" },
  { value: "returned", label: "Returned" },
  { value: "cancelled", label: "Cancelled" },
];

const STATUS_LABELS: Record<BookingStatus, string> = {
  booked: "Booked",
  checked_out: "Checked out",
  overdue: "Overdue",
  returned: "Returned",
  cancelled: "Cancelled",
};

export function BookingFilters({
  current,
  statuses,
}: {
  current: string;
  statuses?: BookingStatus[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const options = statuses
    ? [{ value: "" as const, label: "All" }, ...statuses.map((s) => ({ value: s, label: STATUS_LABELS[s] }))]
    : ALL_STATUSES;

  function setParam(key: string, value: string) {
    const sp = new URLSearchParams(params.toString());
    if (value) sp.set(key, value);
    else sp.delete(key);
    router.push(`${pathname}?${sp.toString()}`, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {options.map((s) => (
          <Button
            key={s.value || "all"}
            variant={current === s.value ? "default" : "outline"}
            size="sm"
            className="shrink-0"
            onClick={() => setParam("status", s.value)}
          >
            {s.label}
          </Button>
        ))}
      </div>
      <div className="relative w-full sm:ml-auto sm:w-64">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          defaultValue={params.get("q") || ""}
          placeholder="Search name or phone…"
          className="h-11 pl-9 text-base"
          onChange={(e) => setParam("q", e.target.value)}
        />
      </div>
    </div>
  );
}

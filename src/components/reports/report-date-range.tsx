"use client";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ReportDateRange({ from, to }: { from: string; to: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function update(key: string, value: string) {
    const sp = new URLSearchParams(params.toString());
    sp.set(key, value);
    router.push(`${pathname}?${sp.toString()}`, { scroll: false });
  }

  return (
    <form
      className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end"
      onSubmit={(e) => e.preventDefault()}
    >
      <div className="space-y-1">
        <Label htmlFor="from">From</Label>
        <Input
          id="from"
          type="date"
          defaultValue={from}
          onChange={(e) => update("from", e.target.value)}
          className="h-11 text-base"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="to">To</Label>
        <Input
          id="to"
          type="date"
          defaultValue={to}
          onChange={(e) => update("to", e.target.value)}
          className="h-11 text-base"
        />
      </div>
    </form>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Camera,
  CalendarClock,
  Package,
  Users,
  ClipboardList,
  BarChart3,
  Settings,
  Plus,
  CalendarPlus,
  KeyRound,
  MoreHorizontal,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: boolean;
};

const NAV: NavItem[] = [
  { href: "/", label: "Today", icon: CalendarClock },
  { href: "/rentals/new", label: "New Rental", icon: Plus, accent: true },
  { href: "/bookings/new", label: "New Booking", icon: CalendarPlus },
  { href: "/inventory", label: "Inventory", icon: Package },
  { href: "/rentals", label: "Rentals", icon: KeyRound },
  { href: "/bookings", label: "Bookings", icon: ClipboardList },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

/** Primary tabs on the phone bottom bar */
const MOBILE_PRIMARY = ["/", "/rentals", "/rentals/new", "/clients"] as const;

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href.endsWith("/new")) return pathname === href;
  if (pathname === href) return true;
  if (!pathname.startsWith(`${href}/`)) return false;
  // Keep list tabs inactive on create pages (e.g. /rentals vs /rentals/new)
  if (pathname.endsWith("/new")) return false;
  return true;
}

function pageTitle(pathname: string) {
  const exact = NAV.find((n) => n.href === pathname);
  if (exact) return exact.label;
  if (pathname.startsWith("/clients/")) return "Client";
  if (pathname.startsWith("/rentals/")) return "Rental";
  if (pathname.startsWith("/bookings/")) return "Booking";
  if (pathname.startsWith("/inventory")) return "Inventory";
  return "Trident";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = React.useState(false);

  React.useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  const primary = MOBILE_PRIMARY.map(
    (href) => NAV.find((n) => n.href === href)!
  );
  const moreItems = NAV.filter((n) => !MOBILE_PRIMARY.includes(n.href as (typeof MOBILE_PRIMARY)[number]));
  const moreActive = moreItems.some((n) => isActive(pathname, n.href));

  return (
    <div className="flex min-h-dvh w-full bg-muted/30">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r bg-background md:flex md:flex-col">
        <div className="flex h-16 items-center gap-2 border-b px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Camera className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="font-semibold">Trident</div>
            <div className="text-xs text-muted-foreground">Gear Rental</div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {NAV.map((n) => {
            const active = isActive(pathname, n.href);
            const Icon = n.icon;
            return (
              <Link
                key={n.href}
                href={n.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  n.accent && !active && "text-primary"
                )}
              >
                <Icon className="h-5 w-5 shrink-0" />
                {n.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden safe-top">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Camera className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold leading-tight">
              {pageTitle(pathname)}
            </div>
            <div className="truncate text-[11px] text-muted-foreground">
              Trident Stores
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:p-6 md:pb-6 lg:p-8">
          {children}
        </main>

        {/* Mobile bottom tabs */}
        <nav
          className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/90 md:hidden safe-bottom"
          aria-label="Primary"
        >
          <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
            {primary.map((n) => {
              const active = isActive(pathname, n.href);
              const Icon = n.icon;
              const isFab = n.href === "/rentals/new";
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className={cn(
                    "relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium",
                    active && !isFab
                      ? "text-primary"
                      : "text-muted-foreground",
                    isFab && "text-primary"
                  )}
                >
                  {isFab ? (
                    <span
                      className={cn(
                        "flex h-11 w-11 -mt-5 items-center justify-center rounded-full shadow-md",
                        active
                          ? "bg-primary text-primary-foreground"
                          : "bg-primary text-primary-foreground"
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                  ) : (
                    <Icon className={cn("h-5 w-5", active && "stroke-[2.25]")} />
                  )}
                  <span className={cn(isFab && "mt-0.5")}>
                    {isFab ? "Rent" : n.label}
                  </span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium",
                moreActive ? "text-primary" : "text-muted-foreground"
              )}
            >
              <MoreHorizontal className="h-5 w-5" />
              More
            </button>
          </div>
        </nav>

        {/* More sheet */}
        {moreOpen && (
          <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true">
            <button
              type="button"
              className="absolute inset-0 bg-black/50"
              aria-label="Close menu"
              onClick={() => setMoreOpen(false)}
            />
            <div className="absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto rounded-t-2xl border bg-background p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl animate-in slide-in-from-bottom-4 duration-200">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold">More</h2>
                <button
                  type="button"
                  className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-muted"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {moreItems.map((n) => {
                  const active = isActive(pathname, n.href);
                  const Icon = n.icon;
                  return (
                    <Link
                      key={n.href}
                      href={n.href}
                      onClick={() => setMoreOpen(false)}
                      className={cn(
                        "flex min-h-14 items-center gap-3 rounded-xl border px-3 py-3 text-sm font-medium",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-card hover:bg-muted"
                      )}
                    >
                      <Icon className="h-5 w-5 shrink-0" />
                      {n.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

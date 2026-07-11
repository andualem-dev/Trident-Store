import { AppShell } from "@/components/app-shell";
import { flagOverdue } from "@/lib/db";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await flagOverdue();
  return <AppShell>{children}</AppShell>;
}

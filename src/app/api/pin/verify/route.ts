import { NextResponse } from "next/server";
import { verifyPin } from "@/lib/pin";
import { setPinSession } from "@/lib/pin-session";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const pin = String(body.pin ?? "");
    const requireRole = body.requireRole as "admin" | undefined;

    const user = await verifyPin(pin);
    if (!user) {
      return NextResponse.json({ error: "PIN not recognized" }, { status: 401 });
    }

    if (requireRole === "admin" && user.role !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    await setPinSession(user);
    return NextResponse.json({ user });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not verify PIN";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

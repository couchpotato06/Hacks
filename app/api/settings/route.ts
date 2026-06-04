import { NextResponse } from "next/server";
import { getSettings, updateSettings } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const settings = await getSettings(user.id);
  return NextResponse.json({ settings });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const patch: {
    balance?: number;
    weeklySave?: number;
    mealBudget?: number;
    mealPlanApplied?: boolean;
  } = {};
  if (body?.balance !== undefined) {
    const n = Number(body.balance);
    if (Number.isFinite(n)) patch.balance = Math.round(n);
  }
  if (body?.weeklySave !== undefined) {
    const n = Number(body.weeklySave);
    if (Number.isFinite(n) && n >= 0) patch.weeklySave = Math.round(n);
  }
  if (body?.mealBudget !== undefined) {
    const n = Number(body.mealBudget);
    if (Number.isFinite(n) && n >= 0) patch.mealBudget = Math.round(n);
  }
  if (typeof body?.mealPlanApplied === "boolean") {
    patch.mealPlanApplied = body.mealPlanApplied;
  }
  const settings = await updateSettings(user.id, patch);
  return NextResponse.json({ settings });
}

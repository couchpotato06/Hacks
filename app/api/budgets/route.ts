import { NextResponse } from "next/server";
import { getBudgets, setBudget, EXPENSE_CATEGORIES } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const budgets = await getBudgets(user.id);
  return NextResponse.json({ budgets });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const category = typeof body?.category === "string" ? body.category : "";
  const amount = Number(body?.amount);

  if (!(EXPENSE_CATEGORIES as readonly string[]).includes(category)) {
    return NextResponse.json({ error: "Invalid category." }, { status: 400 });
  }
  if (!Number.isFinite(amount) || amount < 0) {
    return NextResponse.json({ error: "Amount must be ≥ 0." }, { status: 400 });
  }

  await setBudget(user.id, category, amount);
  const budgets = await getBudgets(user.id);
  return NextResponse.json({ budgets });
}

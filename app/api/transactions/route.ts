import { NextResponse } from "next/server";
import {
  addTransaction,
  listTransactions,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type TxType,
} from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const txs = await listTransactions(user.id);
  return NextResponse.json({ transactions: txs });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const description =
    typeof body?.description === "string" ? body.description.trim() : "";
  const type: TxType = body?.type === "income" ? "income" : "expense";
  const rawCategory =
    typeof body?.category === "string" ? body.category : "Other";
  const amountNum = Number(body?.amount);
  const date =
    typeof body?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
      ? body.date
      : new Date().toISOString().slice(0, 10);

  if (!description) {
    return NextResponse.json({ error: "Description required." }, { status: 400 });
  }
  if (!Number.isFinite(amountNum) || amountNum <= 0) {
    return NextResponse.json(
      { error: "Amount must be a positive number." },
      { status: 400 },
    );
  }
  const allowed: readonly string[] =
    type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const category = allowed.includes(rawCategory) ? rawCategory : "Other";

  const tx = await addTransaction(user.id, {
    description,
    category,
    amount: Math.round(amountNum),
    date,
    type,
  });
  return NextResponse.json({ transaction: tx });
}

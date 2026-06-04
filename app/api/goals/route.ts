import { NextResponse } from "next/server";
import { createGoal, listGoals } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const goals = await listGoals(user.id);
  return NextResponse.json({ goals });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const target = Number(body?.target);

  if (!title || title.length > 60) {
    return NextResponse.json({ error: "Title required (≤ 60 chars)." }, { status: 400 });
  }
  if (!Number.isFinite(target) || target < 100) {
    return NextResponse.json({ error: "Target must be at least ₹100." }, { status: 400 });
  }

  const goal = await createGoal(user.id, title, target);
  return NextResponse.json({ goal });
}

import { NextResponse } from "next/server";
import { listScratchCards } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const cards = await listScratchCards(user.id);
  return NextResponse.json({ cards });
}

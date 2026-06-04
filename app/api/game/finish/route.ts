import { NextResponse } from "next/server";
import {
  awardGameBonusCard,
  GAME_BONUS_THRESHOLD,
  getGameBonusToday,
  GAME_BONUS_PER_DAY,
} from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

// Reasonable upper bound on score; the Memory Match game caps out around
// 8 matches × 10 + 20 complete bonus + 60 time bonus = 160. Anything above
// 250 is bogus.
const MAX_PLAUSIBLE_SCORE = 250;

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const score = Number(body?.score);
  if (!Number.isFinite(score) || score < 0 || score > MAX_PLAUSIBLE_SCORE) {
    return NextResponse.json({ error: "Invalid score." }, { status: 400 });
  }

  if (score < GAME_BONUS_THRESHOLD) {
    const awardedToday = await getGameBonusToday(user.id);
    return NextResponse.json({
      awarded: false,
      reason: "below_threshold",
      threshold: GAME_BONUS_THRESHOLD,
      score: Math.floor(score),
      awardedToday,
      bonusPerDay: GAME_BONUS_PER_DAY,
    });
  }

  const result = await awardGameBonusCard(user.id);
  if (!result.ok) {
    return NextResponse.json({
      awarded: false,
      reason: "limit_reached",
      threshold: GAME_BONUS_THRESHOLD,
      score: Math.floor(score),
      awardedToday: result.awardedToday,
      bonusPerDay: GAME_BONUS_PER_DAY,
    });
  }
  return NextResponse.json({
    awarded: true,
    card: result.card,
    threshold: GAME_BONUS_THRESHOLD,
    score: Math.floor(score),
    awardedToday: result.awardedToday,
    bonusPerDay: GAME_BONUS_PER_DAY,
  });
}

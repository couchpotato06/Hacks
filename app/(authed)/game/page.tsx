import { getCurrentUser } from "@/lib/auth";
import {
  GAME_BONUS_MAX,
  GAME_BONUS_PER_DAY,
  GAME_BONUS_THRESHOLD,
  getGameBonusToday,
} from "@/lib/db";
import { MemoryMatch } from "./MemoryMatch";

export const dynamic = "force-dynamic";

export default async function GamePage() {
  const user = (await getCurrentUser())!;
  const awardedToday = await getGameBonusToday(user.id);
  return (
    <div className="p-6 sm:p-8 space-y-6">
      <header>
        <h1 className="display text-3xl text-brand-green-darker">
          Memory Match
        </h1>
        <p className="text-brand-ink/70 mt-1">
          Flip cards in pairs. Score{" "}
          <strong>{GAME_BONUS_THRESHOLD} points or more</strong> to earn a bonus
          scratch card worth up to <strong>₹{GAME_BONUS_MAX}</strong>. Up to{" "}
          {GAME_BONUS_PER_DAY} bonus cards per day.
        </p>
      </header>
      <MemoryMatch
        threshold={GAME_BONUS_THRESHOLD}
        maxReward={GAME_BONUS_MAX}
        bonusPerDay={GAME_BONUS_PER_DAY}
        initialAwardedToday={awardedToday}
      />
    </div>
  );
}

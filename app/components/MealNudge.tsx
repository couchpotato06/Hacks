"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatINR } from "@/lib/format";

type Props = {
  mealBudget: number;
  applied: boolean;
  detectedReason: string;
};

export function MealNudge({ mealBudget, applied, detectedReason }: Props) {
  const router = useRouter();
  const [optimistic, setOptimistic] = useState(applied);
  const [pending, startTransition] = useTransition();
  const weeklyFundShare = Math.round(mealBudget / 6);

  async function apply() {
    setOptimistic(true);
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mealPlanApplied: true }),
    });
    startTransition(() => router.refresh());
  }

  async function reset() {
    setOptimistic(false);
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mealPlanApplied: false }),
    });
    startTransition(() => router.refresh());
  }

  return (
    <div className="rounded-2xl bg-white/80 border border-brand-green-darker/15 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <h3 className="display text-lg text-brand-ink">
          Proactive Nudge — Meal Budget
        </h3>
        <span className="text-xs text-brand-ink/60">Detected: {detectedReason}</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-center">
        <div className="text-sm text-brand-ink/80">
          <p>
            Suggested meal budget:{" "}
            <strong className="text-brand-green-darker">
              {formatINR(mealBudget)}/week
            </strong>
          </p>
          <p className="mt-1">
            Auto-plan: Save{" "}
            <strong>{formatINR(weeklyFundShare)}/week</strong> into
            &lsquo;Meal Fund&rsquo;
          </p>
        </div>
        <div className="flex justify-center">
          {optimistic ? (
            <button
              onClick={reset}
              disabled={pending}
              className="rounded-xl border-2 border-brand-green-dark px-4 py-2 text-sm font-semibold text-brand-green-darker hover:bg-brand-cream-soft transition disabled:opacity-60"
            >
              Reset plan
            </button>
          ) : (
            <button
              onClick={apply}
              disabled={pending}
              className="rounded-xl bg-brand-green hover:bg-brand-green-dark text-white px-4 py-2 text-sm font-semibold transition disabled:opacity-60"
            >
              Apply meal budget
            </button>
          )}
        </div>
        <div className="text-sm">
          {optimistic ? (
            <p className="text-brand-green-dark">
              ✓ Meal plan active —{" "}
              <strong>{formatINR(weeklyFundShare)}/week</strong> moves into your
              Meal Fund.
            </p>
          ) : (
            <p className="text-brand-ink/60">No plan applied yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

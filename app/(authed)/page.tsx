import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import {
  getBudgets,
  getSettings,
  listGoals,
  listTransactions,
} from "@/lib/db";
import {
  CATEGORY_COLOR,
  computeLiveBalance,
  monthToDate,
  spendByDay,
  totalsByCategory,
} from "@/lib/insights";
import { formatINR } from "@/lib/format";
import { BalanceCard } from "../components/BalanceCard";
import { MealNudge } from "../components/MealNudge";
import { WhatIfSimulator } from "../components/WhatIfSimulator";
import { StatCard } from "../components/StatCard";
import { SpendChart } from "../components/SpendChart";
import { CategoryDonut } from "../components/CategoryDonut";
import { MarketInsights } from "../components/MarketInsights";
import { getMarketSnapshot } from "@/lib/markets";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = (await getCurrentUser())!;
  const [transactions, settings, budgets, goals, market] = await Promise.all([
    listTransactions(user.id),
    getSettings(user.id),
    getBudgets(user.id),
    listGoals(user.id),
    getMarketSnapshot(),
  ]);

  const liveBalance = computeLiveBalance(settings.balance, transactions);
  const mtd = monthToDate(transactions);
  const expenseByCat = totalsByCategory(transactions, "expense");
  const topCat = expenseByCat[0];
  const days = spendByDay(transactions, 14);
  const avgDaily = Math.round(days.reduce((s, n) => s + n, 0) / Math.max(days.length, 1));

  const foodSpend = transactions
    .filter(
      (t) =>
        t.type === "expense" &&
        (t.category === "Food" || t.description.toLowerCase().includes("late")),
    )
    .reduce((s, t) => s + t.amount, 0);
  const detectedReason =
    foodSpend > 500 ? "repeated late-night food orders" : "high meal-category spend";

  // Goal progress for the headline goal (first active one).
  const activeGoal = goals.find((g) => !g.completedAt) ?? goals[0];
  const goalPct = activeGoal
    ? Math.min(100, Math.round((activeGoal.saved / activeGoal.target) * 100))
    : 0;

  // Top 3 budgets with progress.
  const monthSpendByCat = new Map<string, number>();
  for (const t of transactions) {
    if (t.type !== "expense") continue;
    if (!t.date.startsWith(new Date().toISOString().slice(0, 7))) continue;
    monthSpendByCat.set(t.category, (monthSpendByCat.get(t.category) ?? 0) + t.amount);
  }
  const topBudgets = Object.entries(budgets)
    .map(([cat, cap]) => ({
      cat,
      cap,
      spent: monthSpendByCat.get(cat) ?? 0,
      pct: Math.min(100, Math.round(((monthSpendByCat.get(cat) ?? 0) / cap) * 100)),
    }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 3);

  return (
    <div className="p-6 sm:p-8 space-y-6">
      {/* Hero row */}
      <section className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-6 items-stretch">
        <div className="self-center">
          <p className="hand text-brand-green-darker text-xl">
            Hey @{user.username},
          </p>
          <h1 className="display text-4xl sm:text-5xl text-brand-green-darker leading-tight mt-1">
            Stop wondering.
            <br />
            Start saving.
          </h1>
          <p className="mt-4 text-brand-ink/80 max-w-md leading-relaxed">
            Your campus money buddy — track what you spend, plan a tiny weekly
            save, and watch your goals fill up.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/transactions"
              className="rounded-xl bg-brand-green hover:bg-brand-green-dark text-white px-5 py-2.5 font-semibold transition"
            >
              View transactions
            </Link>
            <Link
              href="/goals"
              className="rounded-xl border-2 border-brand-green-darker px-5 py-2.5 font-semibold text-brand-green-darker hover:bg-brand-cream-soft transition"
            >
              Set a goal →
            </Link>
          </div>
        </div>

        <BalanceCard
          balance={liveBalance}
          weeklySave={settings.weeklySave}
          recent={transactions}
        />
      </section>

      {/* Stat row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Spent this month"
          value={formatINR(mtd.spent)}
          hint={topCat ? `Top: ${topCat.category}` : "No spend yet"}
          tone="red"
        />
        <StatCard
          label="Income this month"
          value={formatINR(mtd.income)}
          hint={mtd.net >= 0 ? `Net +${formatINR(mtd.net)}` : `Net -${formatINR(Math.abs(mtd.net))}`}
          tone="green"
        />
        <StatCard
          label="Avg / day (14d)"
          value={formatINR(avgDaily)}
          hint="Rolling window"
        />
        <StatCard
          label="Active goals"
          value={String(goals.filter((g) => !g.completedAt).length)}
          hint={
            goals.length > 0
              ? `${goals.filter((g) => g.completedAt).length} unlocked`
              : "Set your first one"
          }
          tone="gold"
        />
      </section>

      {/* Insights row */}
      <section className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-4">
        <div className="rounded-2xl bg-white/80 border border-brand-green-darker/15 p-5">
          <div className="flex items-baseline justify-between mb-2">
            <h2 className="display text-lg text-brand-ink">Last 14 days</h2>
            <span className="text-xs text-brand-ink/60">daily spend</span>
          </div>
          <SpendChart values={days} height={240} />
          {topBudgets.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="text-xs uppercase tracking-wider text-brand-ink/60">
                Budgets in play
              </p>
              {topBudgets.map((b) => (
                <BudgetRow key={b.cat} {...b} />
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white/80 border border-brand-green-darker/15 p-5">
          <h2 className="display text-lg text-brand-ink mb-2">Where it went</h2>
          <div className="flex items-center justify-center">
            <CategoryDonut
              slices={expenseByCat.slice(0, 6).map((c) => ({
                label: c.category,
                value: c.total,
              }))}
            />
          </div>
          <ul className="mt-4 space-y-1.5 text-sm">
            {expenseByCat.slice(0, 5).map((c) => (
              <li key={c.category} className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span
                    className="inline-block size-2.5 rounded-full"
                    style={{ background: CATEGORY_COLOR[c.category] ?? "#7a6a55" }}
                  />
                  <span className="text-brand-ink">{c.category}</span>
                </span>
                <span className="tabular-nums text-brand-ink/70">
                  {formatINR(c.total)}
                </span>
              </li>
            ))}
            {expenseByCat.length === 0 && (
              <li className="text-sm text-brand-ink/50">
                Add a few expenses to see the split.
              </li>
            )}
          </ul>
        </div>
      </section>

      {/* Active goal preview */}
      {activeGoal && (
        <section className="rounded-2xl bg-white/80 border border-brand-green-darker/15 p-5">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div>
              <h2 className="display text-lg text-brand-ink">
                Goal: {activeGoal.title}
              </h2>
              <p className="text-xs text-brand-ink/60">
                {formatINR(activeGoal.saved)} of {formatINR(activeGoal.target)} saved
                {activeGoal.completedAt && " · unlocked"}
              </p>
            </div>
            <Link
              href="/goals"
              className="text-sm font-semibold text-brand-green-darker hover:underline"
            >
              Manage goals →
            </Link>
          </div>
          <div className="h-3 rounded-full bg-brand-cream-soft overflow-hidden">
            <div
              className="h-full bg-brand-green transition-[width] duration-700"
              style={{ width: `${goalPct}%` }}
            />
          </div>
        </section>
      )}

      <MarketInsights snapshot={market} />

      <MealNudge
        mealBudget={settings.mealBudget}
        applied={settings.mealPlanApplied}
        detectedReason={detectedReason}
      />

      <WhatIfSimulator initialWeeklySave={settings.weeklySave} />
    </div>
  );
}

function BudgetRow({
  cat,
  cap,
  spent,
  pct,
}: {
  cat: string;
  cap: number;
  spent: number;
  pct: number;
}) {
  const tone =
    pct >= 100
      ? "bg-red-500"
      : pct >= 80
        ? "bg-amber-500"
        : "bg-brand-green";
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-brand-ink">{cat}</span>
        <span className="text-brand-ink/70 tabular-nums">
          {formatINR(spent)} / {formatINR(cap)}
        </span>
      </div>
      <div className="h-2 rounded-full bg-brand-cream-soft overflow-hidden">
        <div
          className={`h-full ${tone} transition-[width] duration-700`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatINR } from "@/lib/format";
import { colorFor } from "@/lib/insights";

type Row = { category: string; cap: number; spent: number };

export function BudgetEditor({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [drafts, setDrafts] = useState<Record<string, string>>(
    Object.fromEntries(rows.map((r) => [r.category, r.cap ? String(r.cap) : ""])),
  );
  const [savingCat, setSavingCat] = useState<string | null>(null);

  async function save(category: string) {
    const amount = Number(drafts[category] || 0);
    if (!Number.isFinite(amount) || amount < 0) return;
    setSavingCat(category);
    try {
      await fetch("/api/budgets", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ category, amount }),
      });
      startTransition(() => router.refresh());
    } finally {
      setSavingCat(null);
    }
  }

  return (
    <section className="space-y-3">
      {rows.map((r) => {
        const pct = r.cap > 0 ? Math.min(100, Math.round((r.spent / r.cap) * 100)) : 0;
        const tone =
          r.cap === 0
            ? "bg-brand-cream-soft"
            : pct >= 100
              ? "bg-red-500"
              : pct >= 80
                ? "bg-amber-500"
                : "bg-brand-green";
        const dot = colorFor(r.category);
        const draft = drafts[r.category];
        const dirty = (Number(draft) || 0) !== r.cap;
        return (
          <div
            key={r.category}
            className="rounded-2xl bg-white/80 border border-brand-green-darker/15 p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-3">
                <span
                  className="inline-block size-3 rounded-full"
                  style={{ background: dot }}
                />
                <h3 className="display text-lg text-brand-ink">{r.category}</h3>
                {r.cap > 0 && (
                  <span className="text-xs text-brand-ink/60 tabular-nums">
                    {formatINR(r.spent)} / {formatINR(r.cap)} · {pct}%
                  </span>
                )}
                {r.cap === 0 && (
                  <span className="text-xs text-brand-ink/50">No cap set</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-brand-ink/60">₹</span>
                <input
                  type="number"
                  min={0}
                  step={50}
                  placeholder="0"
                  value={draft}
                  onChange={(e) =>
                    setDrafts((d) => ({ ...d, [r.category]: e.target.value }))
                  }
                  className="w-28 rounded-lg border border-brand-green-darker/20 bg-white px-2 py-1.5 text-sm tabular-nums outline-none focus:border-brand-green"
                />
                <button
                  onClick={() => save(r.category)}
                  disabled={!dirty || savingCat === r.category || pending}
                  className="rounded-lg bg-brand-green hover:bg-brand-green-dark text-white text-xs font-semibold px-3 py-1.5 disabled:opacity-50"
                >
                  {savingCat === r.category ? "Saving…" : "Save"}
                </button>
              </div>
            </div>
            <div className="h-3 rounded-full bg-brand-cream-soft overflow-hidden">
              <div
                className={`h-full ${tone} transition-[width] duration-700`}
                style={{ width: `${pct}%` }}
              />
            </div>
            {r.cap > 0 && pct >= 100 && (
              <p className="text-xs text-red-700 mt-2">
                Over budget by {formatINR(r.spent - r.cap)} this month.
              </p>
            )}
            {r.cap > 0 && pct >= 80 && pct < 100 && (
              <p className="text-xs text-amber-700 mt-2">
                Almost there — only {formatINR(r.cap - r.spent)} left.
              </p>
            )}
          </div>
        );
      })}
    </section>
  );
}

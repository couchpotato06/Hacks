"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Transaction } from "@/lib/db";
import { formatINR } from "@/lib/format";
import { colorFor } from "@/lib/insights";

type Props = { initial: Transaction[] };

const FILTERS = ["All", "Expense", "Income"] as const;

export function TransactionsExplorer({ initial }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");

  const categories = useMemo(() => {
    const s = new Set<string>();
    for (const t of initial) s.add(t.category);
    return ["All", ...Array.from(s).sort()];
  }, [initial]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initial.filter((t) => {
      if (filter === "Expense" && t.type !== "expense") return false;
      if (filter === "Income" && t.type !== "income") return false;
      if (category !== "All" && t.category !== category) return false;
      if (q && !t.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [initial, filter, query, category]);

  const totalExpense = filtered
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + t.amount, 0);
  const totalIncome = filtered
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + t.amount, 0);

  async function remove(id: string) {
    await fetch(`/api/transactions/${id}`, { method: "DELETE" });
    startTransition(() => router.refresh());
  }

  return (
    <section className="rounded-2xl bg-white/80 border border-brand-green-darker/15 overflow-hidden">
      <div className="p-4 sm:p-5 flex flex-wrap items-center gap-3 border-b border-brand-green-darker/10">
        <div className="flex gap-1 p-1 rounded-full bg-brand-cream-soft text-xs">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-full transition ${
                filter === f
                  ? "bg-brand-green text-white"
                  : "text-brand-ink/70 hover:text-brand-ink"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-brand-green-darker/20 bg-white px-3 py-1.5 text-sm"
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c === "All" ? "All categories" : c}
            </option>
          ))}
        </select>
        <input
          type="search"
          placeholder="Search description…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 min-w-[180px] rounded-lg border border-brand-green-darker/20 bg-white px-3 py-1.5 text-sm focus:border-brand-green outline-none"
        />
        <div className="text-xs text-brand-ink/70 tabular-nums">
          <span className="text-red-700">- {formatINR(totalExpense)}</span>
          <span className="mx-2">·</span>
          <span className="text-brand-green-darker">+ {formatINR(totalIncome)}</span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-brand-cream-soft/60 text-brand-ink/70">
            <tr>
              <th className="text-left font-semibold py-2 px-5">Date</th>
              <th className="text-left font-semibold py-2 px-5">Description</th>
              <th className="text-left font-semibold py-2 px-5">Category</th>
              <th className="text-right font-semibold py-2 px-5">Amount</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="text-center text-brand-ink/50 py-10 px-5"
                >
                  Nothing matches that filter — try clearing it.
                </td>
              </tr>
            ) : (
              filtered.map((t) => (
                <tr
                  key={t.id}
                  className="border-t border-brand-green-darker/10 hover:bg-brand-cream-soft/40"
                >
                  <td className="py-2 px-5 text-brand-ink/70 tabular-nums">
                    {t.date}
                  </td>
                  <td className="py-2 px-5">{t.description}</td>
                  <td className="py-2 px-5">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full text-xs font-medium px-2 py-0.5 text-white"
                      style={{ background: colorFor(t.category) }}
                    >
                      {t.category}
                    </span>
                  </td>
                  <td
                    className={`py-2 px-5 text-right tabular-nums font-semibold ${
                      t.type === "income"
                        ? "text-brand-green-darker"
                        : "text-red-700"
                    }`}
                  >
                    {t.type === "income" ? "+" : "-"}
                    {formatINR(t.amount)}
                  </td>
                  <td className="py-2 pr-4">
                    <button
                      onClick={() => remove(t.id)}
                      disabled={pending}
                      className="text-brand-ink/40 hover:text-red-600 text-sm disabled:opacity-50"
                      aria-label="Delete transaction"
                      title="Delete"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

import type { Transaction } from "./db";

export type CategoryTotal = { category: string; total: number };

export function totalsByCategory(
  txs: Transaction[],
  type: "expense" | "income" = "expense",
): CategoryTotal[] {
  const map = new Map<string, number>();
  for (const t of txs) {
    if (t.type !== type) continue;
    map.set(t.category, (map.get(t.category) ?? 0) + t.amount);
  }
  return [...map.entries()]
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);
}

export function spendByDay(txs: Transaction[], days = 14): number[] {
  const out = new Array(days).fill(0) as number[];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (const t of txs) {
    if (t.type !== "expense") continue;
    const d = new Date(t.date);
    const diff = Math.floor((today.getTime() - d.getTime()) / 86400000);
    if (diff >= 0 && diff < days) {
      out[days - 1 - diff] += t.amount;
    }
  }
  return out;
}

export function monthToDate(txs: Transaction[]): {
  spent: number;
  income: number;
  net: number;
} {
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  let spent = 0;
  let income = 0;
  for (const t of txs) {
    if (!t.date.startsWith(monthKey)) continue;
    if (t.type === "expense") spent += t.amount;
    else income += t.amount;
  }
  return { spent, income, net: income - spent };
}

export function computeLiveBalance(
  baseBalance: number,
  txs: Transaction[],
): number {
  let bal = baseBalance;
  for (const t of txs) {
    if (t.type === "income") bal += t.amount;
    else bal -= t.amount;
  }
  return Math.max(0, bal);
}

// Stable Monopoly-friendly category colors.
export const CATEGORY_COLOR: Record<string, string> = {
  Food: "#e07a3f",
  Coffee: "#a45a2a",
  Transport: "#3d7ab8",
  Groceries: "#3f9d6a",
  Tuition: "#7c5cbf",
  Subscriptions: "#c45a8a",
  Shopping: "#c95757",
  Entertainment: "#d4a017",
  Allowance: "#1f6b3a",
  "Part-time": "#0f3a1e",
  Scholarship: "#2b8a5a",
  Gift: "#b86a2b",
  Other: "#7a6a55",
};

export function colorFor(cat: string): string {
  return CATEGORY_COLOR[cat] ?? "#7a6a55";
}

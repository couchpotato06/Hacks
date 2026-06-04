import { getCurrentUser } from "@/lib/auth";
import { EXPENSE_CATEGORIES, getBudgets, listTransactions } from "@/lib/db";
import { BudgetEditor } from "./BudgetEditor";

export const dynamic = "force-dynamic";

export default async function BudgetsPage() {
  const user = (await getCurrentUser())!;
  const [budgets, txs] = await Promise.all([
    getBudgets(user.id),
    listTransactions(user.id),
  ]);

  const monthKey = new Date().toISOString().slice(0, 7);
  const spentByCat: Record<string, number> = {};
  for (const t of txs) {
    if (t.type !== "expense") continue;
    if (!t.date.startsWith(monthKey)) continue;
    spentByCat[t.category] = (spentByCat[t.category] ?? 0) + t.amount;
  }

  const rows = EXPENSE_CATEGORIES.map((cat) => ({
    category: cat,
    cap: budgets[cat] ?? 0,
    spent: spentByCat[cat] ?? 0,
  }));

  return (
    <div className="p-6 sm:p-8 space-y-6">
      <header>
        <h1 className="display text-3xl text-brand-green-darker">Budgets</h1>
        <p className="text-brand-ink/70 mt-1">
          Set a monthly cap per category. We&apos;ll warn you as you approach
          the line and stop you from sleepwalking past it.
        </p>
      </header>
      <BudgetEditor rows={rows} />
    </div>
  );
}

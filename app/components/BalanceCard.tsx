import type { Transaction } from "@/lib/db";
import { formatINR } from "@/lib/format";
import { AddTransactionForm } from "./AddTransactionForm";

type Props = {
  balance: number;
  weeklySave: number;
  recent: Transaction[];
};

export function BalanceCard({ balance, weeklySave, recent }: Props) {
  return (
    <div className="rounded-3xl bg-brand-ink text-brand-cream-soft p-6 shadow-xl">
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-brand-cream-soft/60">
            Balance
          </p>
          <p className="display text-4xl mt-1 tabular-nums">{formatINR(balance)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wider text-brand-cream-soft/60">
            Weekly saver
          </p>
          <p className="display text-2xl mt-1 tabular-nums">{formatINR(weeklySave)}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-brand-cream-soft/10 border border-brand-cream-soft/15 p-4">
        <p className="text-sm font-semibold text-brand-cream-soft mb-3">
          Recent activity
        </p>
        {recent.length === 0 ? (
          <p className="text-sm text-brand-cream-soft/60">No transactions yet.</p>
        ) : (
          <ul className="space-y-2">
            {recent.slice(0, 5).map((t) => (
              <li key={t.id} className="flex items-center justify-between text-sm">
                <span className="truncate pr-3 text-brand-cream-soft/90">
                  {t.description}
                </span>
                <span
                  className={`tabular-nums font-medium ${
                    t.type === "income" ? "text-emerald-300" : "text-brand-cream-soft"
                  }`}
                >
                  {t.type === "income" ? "+" : "-"}
                  {formatINR(t.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4">
        <p className="text-xs uppercase tracking-wider text-brand-cream-soft/60 mb-2">
          Quick add
        </p>
        <AddTransactionForm />
      </div>
    </div>
  );
}

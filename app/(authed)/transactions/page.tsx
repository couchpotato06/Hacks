import { getCurrentUser } from "@/lib/auth";
import { listTransactions } from "@/lib/db";
import { AddTransactionForm } from "../../components/AddTransactionForm";
import { TransactionsExplorer } from "./TransactionsExplorer";

export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const user = (await getCurrentUser())!;
  const txs = await listTransactions(user.id);
  return (
    <div className="p-6 sm:p-8 space-y-6">
      <header>
        <h1 className="display text-3xl text-brand-green-darker">
          Transactions
        </h1>
        <p className="text-brand-ink/70 mt-1">
          Every rupee in and out — filter, search, and add new ones.
        </p>
      </header>
      <section className="rounded-2xl bg-white/80 border border-brand-green-darker/15 p-5">
        <h2 className="display text-lg text-brand-ink mb-3">Add a transaction</h2>
        <AddTransactionForm variant="light" />
      </section>
      <TransactionsExplorer initial={txs} />
    </div>
  );
}

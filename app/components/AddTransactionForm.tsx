"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const EXPENSE = [
  "Food",
  "Coffee",
  "Transport",
  "Groceries",
  "Tuition",
  "Subscriptions",
  "Shopping",
  "Entertainment",
  "Other",
];
const INCOME = ["Allowance", "Part-time", "Scholarship", "Gift", "Other"];

type Props = {
  variant?: "dark" | "light";
  onAdded?: () => void;
};

export function AddTransactionForm({ variant = "dark", onAdded }: Props) {
  const router = useRouter();
  const [type, setType] = useState<"expense" | "income">("expense");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDark = variant === "dark";
  const categories = type === "expense" ? EXPENSE : INCOME;

  function changeType(next: "expense" | "income") {
    setType(next);
    setCategory(next === "expense" ? "Food" : "Allowance");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          description,
          amount: Number(amount),
          category,
          type,
          date: new Date().toISOString().slice(0, 10),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Could not add transaction.");
        return;
      }
      setDescription("");
      setAmount("");
      onAdded?.();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const inputClass = isDark
    ? "rounded-lg bg-brand-paper/95 text-brand-ink px-3 py-2 text-sm outline-none placeholder:text-brand-ink/40"
    : "rounded-lg bg-white border border-brand-green-darker/20 text-brand-ink px-3 py-2 text-sm outline-none placeholder:text-brand-ink/40 focus:border-brand-green";

  return (
    <form
      onSubmit={submit}
      className={`rounded-xl ${
        isDark
          ? "bg-brand-cream-soft/10 border border-brand-cream-soft/15"
          : "bg-brand-cream-soft/40 border border-brand-green-darker/15"
      } p-3 space-y-2`}
    >
      <div
        className={`flex gap-1 p-1 rounded-full text-xs ${
          isDark ? "bg-brand-cream-soft/15" : "bg-white/70 border border-brand-green-darker/15"
        }`}
      >
        <button
          type="button"
          onClick={() => changeType("expense")}
          className={`flex-1 py-1.5 rounded-full transition ${
            type === "expense"
              ? "bg-red-600 text-white"
              : isDark
                ? "text-brand-cream-soft/80"
                : "text-brand-ink/70"
          }`}
        >
          - Expense
        </button>
        <button
          type="button"
          onClick={() => changeType("income")}
          className={`flex-1 py-1.5 rounded-full transition ${
            type === "income"
              ? "bg-brand-green text-white"
              : isDark
                ? "text-brand-cream-soft/80"
                : "text-brand-ink/70"
          }`}
        >
          + Income
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px_140px] gap-2">
        <input
          type="text"
          required
          placeholder={
            type === "expense" ? "What did you spend on?" : "What was the income?"
          }
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={inputClass}
        />
        <input
          type="number"
          required
          min={1}
          step={1}
          placeholder="₹ amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={`${inputClass} tabular-nums`}
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={inputClass}
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <p className={`text-xs ${isDark ? "text-red-300" : "text-red-700"}`}>
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className={`w-full rounded-lg text-white text-sm font-semibold py-2 transition disabled:opacity-60 ${
          type === "expense"
            ? "bg-red-600 hover:bg-red-700"
            : "bg-brand-green hover:bg-brand-green-dark"
        }`}
      >
        {busy ? "Saving…" : type === "expense" ? "Add expense" : "Add income"}
      </button>
    </form>
  );
}

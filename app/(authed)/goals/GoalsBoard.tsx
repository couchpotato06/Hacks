"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Goal } from "@/lib/db";
import { formatINR } from "@/lib/format";

type Props = { initial: Goal[] };

type Patch =
  | { type: "update"; goal: Goal }
  | { type: "delete"; id: string };

export function GoalsBoard({ initial }: Props) {
  const router = useRouter();
  const [goals, applyPatch] = useOptimistic<Goal[], Patch>(
    initial,
    (state, patch) => {
      if (patch.type === "delete") return state.filter((g) => g.id !== patch.id);
      return state.map((g) => (g.id === patch.goal.id ? patch.goal : g));
    },
  );
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justCompleted, setJustCompleted] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/goals", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, target: Number(target) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Could not create goal.");
        return;
      }
      setTitle("");
      setTarget("");
      startTransition(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  function contribute(goal: Goal, amount: number) {
    if (amount <= 0 || goal.completedAt) return;
    startTransition(async () => {
      // Optimistic snap so the bar fills immediately.
      const projectedSaved = Math.min(goal.target, goal.saved + Math.round(amount));
      const wouldComplete = projectedSaved >= goal.target;
      applyPatch({
        type: "update",
        goal: {
          ...goal,
          saved: projectedSaved,
          completedAt: wouldComplete ? Date.now() : goal.completedAt,
        },
      });
      const res = await fetch(`/api/goals/${goal.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.goal && !goal.completedAt && data.goal.completedAt) {
        setJustCompleted(goal.id);
        setTimeout(() => setJustCompleted(null), 2500);
      }
      router.refresh();
    });
  }

  function remove(goal: Goal) {
    if (!confirm(`Delete goal "${goal.title}"?`)) return;
    startTransition(async () => {
      applyPatch({ type: "delete", id: goal.id });
      await fetch(`/api/goals/${goal.id}`, { method: "DELETE" });
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={create}
        className="rounded-2xl bg-white/80 border border-brand-green-darker/15 p-5 grid grid-cols-1 sm:grid-cols-[1fr_140px_auto] gap-2"
      >
        <input
          required
          maxLength={60}
          placeholder="What are you saving for?"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="rounded-lg border border-brand-green-darker/20 bg-white px-3 py-2 text-sm focus:border-brand-green outline-none"
        />
        <input
          required
          type="number"
          min={100}
          step={50}
          placeholder="Target ₹"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          className="rounded-lg border border-brand-green-darker/20 bg-white px-3 py-2 text-sm tabular-nums focus:border-brand-green outline-none"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-brand-green hover:bg-brand-green-dark text-white text-sm font-semibold px-4 py-2 disabled:opacity-60"
        >
          {busy ? "Adding…" : "Add goal"}
        </button>
        {error && (
          <p className="sm:col-span-3 text-sm text-red-700">{error}</p>
        )}
      </form>

      {goals.length === 0 ? (
        <p className="rounded-2xl bg-white/60 border border-dashed border-brand-green-darker/30 p-8 text-center text-brand-ink/60">
          No goals yet — add your first one above.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((g) => (
            <GoalCard
              key={g.id}
              goal={g}
              onContribute={(amt) => contribute(g, amt)}
              onDelete={() => remove(g)}
              celebrate={justCompleted === g.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function GoalCard({
  goal,
  onContribute,
  onDelete,
  celebrate,
}: {
  goal: Goal;
  onContribute: (amount: number) => void;
  onDelete: () => void;
  celebrate: boolean;
}) {
  const [amt, setAmt] = useState("");
  const pct = Math.min(100, Math.round((goal.saved / goal.target) * 100));
  const done = goal.saved >= goal.target;

  return (
    <div
      className={`relative rounded-2xl border p-5 overflow-hidden transition ${
        done
          ? "bg-brand-green text-white border-brand-green-dark"
          : "bg-white/80 border-brand-green-darker/15 text-brand-ink"
      }`}
    >
      {celebrate && <Confetti />}
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-3">
          <Chest open={done} />
          <div>
            <h3 className="display text-xl leading-tight">{goal.title}</h3>
            <p className={`text-xs ${done ? "text-white/80" : "text-brand-ink/60"}`}>
              {formatINR(goal.saved)} of {formatINR(goal.target)} ·{" "}
              {done ? "Unlocked" : `${pct}%`}
            </p>
          </div>
        </div>
        <button
          onClick={onDelete}
          className={`text-sm opacity-50 hover:opacity-100 ${
            done ? "text-white" : "text-brand-ink"
          }`}
          aria-label="Delete goal"
          title="Delete"
        >
          ✕
        </button>
      </div>
      <div
        className={`h-3 rounded-full overflow-hidden ${
          done ? "bg-white/20" : "bg-brand-cream-soft"
        }`}
      >
        <div
          className={`h-full transition-[width] duration-700 ${
            done ? "bg-white" : "bg-brand-green"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {[50, 100, 500].map((preset) => (
          <button
            key={preset}
            onClick={() => onContribute(preset)}
            disabled={done}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition disabled:opacity-40 ${
              done
                ? "bg-white/15 text-white hover:bg-white/25"
                : "bg-brand-cream-soft text-brand-green-darker hover:bg-brand-cream"
            }`}
          >
            +{formatINR(preset)}
          </button>
        ))}
        <div className="flex gap-1 ml-auto">
          <input
            type="number"
            min={1}
            step={1}
            placeholder="Custom ₹"
            value={amt}
            onChange={(e) => setAmt(e.target.value)}
            disabled={done}
            className={`w-24 rounded-lg px-2 py-1 text-xs tabular-nums outline-none ${
              done
                ? "bg-white/10 text-white placeholder:text-white/60 border border-white/20"
                : "bg-white border border-brand-green-darker/20 focus:border-brand-green"
            }`}
          />
          <button
            onClick={() => {
              const n = Number(amt);
              if (Number.isFinite(n) && n > 0) {
                onContribute(n);
                setAmt("");
              }
            }}
            disabled={done}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition disabled:opacity-40 ${
              done
                ? "bg-white/15 text-white hover:bg-white/25"
                : "bg-brand-green text-white hover:bg-brand-green-dark"
            }`}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

function Chest({ open }: { open: boolean }) {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="2" fill="none">
        <rect x="4" y="13" width="28" height="17" rx="2" />
        <path d="M4 19h28" />
        <path d="M15 19v3h6v-3" />
        <path
          d="M6 13v-1a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v1"
          style={{
            transform: open ? "translateY(-6px) rotate(-8deg)" : "none",
            transformOrigin: "right",
            transition: "transform 400ms",
          }}
        />
      </g>
      {open && (
        <g fill="#fbbf24">
          <circle cx="14" cy="10" r="1.6" />
          <circle cx="22" cy="8" r="1.6" />
          <circle cx="18" cy="6" r="1.6" />
        </g>
      )}
    </svg>
  );
}

function Confetti() {
  const pieces = Array.from({ length: 28 });
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((_, i) => {
        const left = (i / pieces.length) * 100;
        const colors = ["#fbbf24", "#22c55e", "#ffffff", "#f59e0b", "#86efac"];
        const c = colors[i % colors.length];
        const delay = (i % 6) * 0.08;
        return (
          <span
            key={i}
            className="absolute top-0 size-2 rounded-sm animate-confetti"
            style={{
              left: `${left}%`,
              background: c,
              animationDelay: `${delay}s`,
            }}
          />
        );
      })}
    </div>
  );
}

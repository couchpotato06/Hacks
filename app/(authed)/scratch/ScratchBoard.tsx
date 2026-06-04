"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ScratchCard as Card } from "@/lib/db";
import { formatINR } from "@/lib/format";
import { ScratchCard } from "./ScratchCard";

type Props = { initial: Card[] };

type Patch = { id: string; card: Card };

export function ScratchBoard({ initial }: Props) {
  const router = useRouter();
  const [cards, applyPatch] = useOptimistic<Card[], Patch>(
    initial,
    (state, patch) => state.map((c) => (c.id === patch.id ? patch.card : c)),
  );
  const [pending, startTransition] = useTransition();
  const [celebrateId, setCelebrateId] = useState<string | null>(null);

  const available = useMemo(() => cards.filter((c) => !c.scratchedAt), [cards]);
  const scratched = useMemo(() => cards.filter((c) => c.scratchedAt), [cards]);
  const earnedToday = scratched
    .filter((c) => c.grantDate === new Date().toISOString().slice(0, 10))
    .reduce((s, c) => s + (c.value ?? 0), 0);

  async function reveal(card: Card): Promise<Card | null> {
    const res = await fetch(`/api/scratch/${card.id}`, { method: "POST" });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const updated = data?.card as Card | undefined;
    if (!updated) return null;
    startTransition(() => {
      applyPatch({ id: updated.id, card: updated });
      router.refresh();
    });
    setCelebrateId(updated.id);
    setTimeout(() => setCelebrateId((cur) => (cur === updated.id ? null : cur)), 2400);
    return updated;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white/80 border border-brand-green-darker/15 p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-6">
          <Stat label="Available today" value={String(available.length)} />
          <Stat label="Scratched today" value={String(scratched.filter(c => c.grantDate === new Date().toISOString().slice(0,10)).length)} />
          <Stat
            label="Earned today"
            value={formatINR(earnedToday)}
            tone="green"
          />
        </div>
        <p className="text-xs text-brand-ink/60 max-w-xs">
          Cards refill at midnight. Scratch what you have — they don&apos;t roll
          over.
        </p>
      </div>

      {available.length === 0 && scratched.length === 0 ? (
        <p className="rounded-2xl bg-white/60 border border-dashed border-brand-green-darker/30 p-8 text-center text-brand-ink/60">
          No cards yet — refresh in a moment.
        </p>
      ) : (
        <>
          {available.length > 0 && (
            <section>
              <h2 className="display text-lg text-brand-ink mb-3">
                Today&apos;s cards
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {available.map((card, i) => (
                  <ScratchCard
                    key={card.id}
                    card={card}
                    onReveal={() => reveal(card)}
                    celebrate={celebrateId === card.id}
                    paletteIndex={i}
                    disabled={pending}
                  />
                ))}
              </div>
            </section>
          )}

          {scratched.length > 0 && (
            <section>
              <h2 className="display text-lg text-brand-ink mb-3">
                Already scratched
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {scratched.map((card, i) => (
                  <ScratchCard
                    key={card.id}
                    card={card}
                    onReveal={async () => null}
                    celebrate={false}
                    paletteIndex={i}
                    compact
                    disabled
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "ink",
}: {
  label: string;
  value: string;
  tone?: "ink" | "green";
}) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-brand-ink/60">{label}</p>
      <p
        className={`display text-2xl tabular-nums ${
          tone === "green" ? "text-brand-green-darker" : "text-brand-ink"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

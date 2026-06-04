import type { MarketInsight, MarketSnapshot } from "@/lib/markets";

const ACCENT: Record<MarketInsight["direction"], string> = {
  up: "text-emerald-700 bg-emerald-50 border-emerald-200",
  down: "text-red-700 bg-red-50 border-red-200",
  flat: "text-brand-ink/70 bg-brand-cream-soft border-brand-green-darker/15",
};

const ARROW: Record<MarketInsight["direction"], string> = {
  up: "▲",
  down: "▼",
  flat: "■",
};

function formatPct(pct: number): string {
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}%`;
}

function relTime(ts: number): string {
  const mins = Math.max(1, Math.round((Date.now() - ts) / 60000));
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  return `${hrs}h ago`;
}

export function MarketInsights({ snapshot }: { snapshot: MarketSnapshot }) {
  const { insights, fetchedAt, stale } = snapshot;
  return (
    <section className="rounded-2xl bg-white/80 border border-brand-green-darker/15 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div>
          <h2 className="display text-lg text-brand-ink">
            Markets this week, in plain English
          </h2>
          <p className="text-xs text-brand-ink/60">
            Three numbers worth knowing if you&apos;re just getting started.
          </p>
        </div>
        <span className="text-[11px] text-brand-ink/50">
          Updated {relTime(fetchedAt)}
          {stale ? " · cached (live feed unavailable)" : ""}
        </span>
      </div>

      {insights.length === 0 ? (
        <p className="text-sm text-brand-ink/60">
          We couldn&apos;t reach the market feed just now — check back in a few
          minutes.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {insights.map((i) => (
            <article
              key={i.key}
              className="rounded-xl border border-brand-green-darker/10 bg-brand-paper/60 p-4 flex flex-col"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <h3 className="text-sm font-semibold text-brand-ink">
                  {i.label}
                </h3>
                <span
                  className={`text-[11px] font-semibold rounded-full px-2 py-0.5 border ${ACCENT[i.direction]} tabular-nums`}
                >
                  {ARROW[i.direction]} {formatPct(i.changePct)}
                </span>
              </div>
              <p className="display text-2xl tabular-nums text-brand-green-darker">
                {i.display}
              </p>
              <p className="text-sm text-brand-ink/80 mt-2 leading-relaxed">
                {i.summary}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

import YahooFinance from "yahoo-finance2";
import { getRedis } from "./redis";

// yahoo-finance2 v3 ships as a class; one instance is enough for the lifetime
// of the process.
const yahoo = new YahooFinance();

export type MarketInsight = {
  key: "sensex" | "nasdaq" | "gold";
  label: string;
  display: string; // formatted current value, e.g. "78,420" or "₹7,210/g"
  changePct: number; // week change as a decimal % e.g. 1.24
  direction: "up" | "down" | "flat";
  summary: string; // 1–2 sentence beginner-friendly explanation
};

export type MarketSnapshot = {
  insights: MarketInsight[];
  fetchedAt: number;
  stale: boolean; // true if we served from cache without a successful refresh
};

const CACHE_KEY = "markets:snapshot:v1";
const CACHE_TTL_SECONDS = 60 * 60; // 1 hour

const SYMBOLS = {
  sensex: "^BSESN",
  nasdaq: "^IXIC",
  goldUsd: "GC=F",
  usdInr: "INR=X",
} as const;

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

type Candle = { date: Date; close: number | null | undefined };

async function fetchSeries(symbol: string): Promise<Candle[]> {
  // Pull ~3 weeks of daily candles; we need a value from ~7 days ago to
  // compute the week-over-week change.
  const res = await yahoo.chart(symbol, {
    period1: daysAgo(21),
    interval: "1d",
  });
  return (res?.quotes ?? []).map((q) => ({
    date: q.date,
    close: q.close ?? null,
  }));
}

function lastClose(series: Candle[]): number | null {
  for (let i = series.length - 1; i >= 0; i--) {
    if (series[i].close != null) return series[i].close as number;
  }
  return null;
}

function weekAgoClose(series: Candle[]): number | null {
  // Walk back ~5 trading days from the end (Yahoo skips weekends/holidays).
  const trading = series.filter((q) => q.close != null);
  if (trading.length < 2) return null;
  const tail = trading[trading.length - 1];
  // Prefer the candle whose date is closest to 7 calendar days before `tail`.
  const target = new Date(tail.date.getTime() - 7 * 86400000);
  let best: Candle | null = null;
  let bestDiff = Infinity;
  for (const c of trading) {
    if (c === tail) continue;
    const diff = Math.abs(c.date.getTime() - target.getTime());
    if (diff < bestDiff) {
      best = c;
      bestDiff = diff;
    }
  }
  return (best?.close as number | undefined) ?? null;
}

function pctChange(now: number, past: number): number {
  if (!past) return 0;
  return ((now - past) / past) * 100;
}

function direction(pct: number): "up" | "down" | "flat" {
  if (pct > 0.15) return "up";
  if (pct < -0.15) return "down";
  return "flat";
}

function formatIndex(n: number): string {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

function formatPct(pct: number): string {
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}%`;
}

function sensexSentence(pct: number): string {
  const d = direction(pct);
  if (d === "up") {
    return `Indian big-company stocks are up ${formatPct(pct)} this week, a hint that investors are feeling optimistic about the local economy.`;
  }
  if (d === "down") {
    return `Indian big-company stocks slipped ${formatPct(pct)} this week — usually a sign investors are taking some money off the table.`;
  }
  return "Indian big-company stocks barely moved this week — markets traded sideways with no major news pushing them either way.";
}

function nasdaqSentence(pct: number): string {
  const d = direction(pct);
  if (d === "up") {
    return `US tech stocks climbed ${formatPct(pct)} this week. NASDAQ leans heavily on Apple, Microsoft, Nvidia and the like, so this often tracks how hot the AI / tech mood is.`;
  }
  if (d === "down") {
    return `US tech stocks pulled back ${formatPct(pct)} this week. NASDAQ swings with Apple, Microsoft, Nvidia and friends — short-term dips here are common.`;
  }
  return "US tech stocks were flat this week — NASDAQ paused after recent moves, with no big surprises out of the Apple/Microsoft/Nvidia crowd.";
}

function goldSentence(pct: number): string {
  const d = direction(pct);
  if (d === "up") {
    return `Gold is up ${formatPct(pct)} this week. People often buy gold when they're nervous about stocks or the rupee — a small rise like this is normal.`;
  }
  if (d === "down") {
    return `Gold is down ${formatPct(pct)} this week. When markets feel calm, gold tends to drift lower because investors prefer growthier assets.`;
  }
  return "Gold barely moved this week — no big rush to safe-haven assets, no panic selling either.";
}

async function buildInsights(): Promise<MarketInsight[]> {
  const [sensexSeries, nasdaqSeries, goldSeries, usdInrSeries] = await Promise.all([
    fetchSeries(SYMBOLS.sensex),
    fetchSeries(SYMBOLS.nasdaq),
    fetchSeries(SYMBOLS.goldUsd),
    fetchSeries(SYMBOLS.usdInr),
  ]);

  const sensexLast = lastClose(sensexSeries);
  const sensexWeek = weekAgoClose(sensexSeries);
  const nasdaqLast = lastClose(nasdaqSeries);
  const nasdaqWeek = weekAgoClose(nasdaqSeries);
  const goldLast = lastClose(goldSeries);
  const goldWeek = weekAgoClose(goldSeries);
  const usdInrLast = lastClose(usdInrSeries) ?? 83;

  if (!sensexLast || !sensexWeek || !nasdaqLast || !nasdaqWeek || !goldLast || !goldWeek) {
    throw new Error("INCOMPLETE_DATA");
  }

  const sensexPct = pctChange(sensexLast, sensexWeek);
  const nasdaqPct = pctChange(nasdaqLast, nasdaqWeek);
  const goldPct = pctChange(goldLast, goldWeek);

  // Gold quote is USD per troy ounce; convert to INR per gram for relatability.
  const goldInrPerGram = (goldLast * usdInrLast) / 31.1035;

  return [
    {
      key: "sensex",
      label: "BSE Sensex",
      display: formatIndex(sensexLast),
      changePct: sensexPct,
      direction: direction(sensexPct),
      summary: sensexSentence(sensexPct),
    },
    {
      key: "nasdaq",
      label: "NASDAQ (US tech)",
      display: formatIndex(nasdaqLast),
      changePct: nasdaqPct,
      direction: direction(nasdaqPct),
      summary: nasdaqSentence(nasdaqPct),
    },
    {
      key: "gold",
      label: "Gold",
      display: `₹${goldInrPerGram.toLocaleString("en-IN", {
        maximumFractionDigits: 0,
      })}/g`,
      changePct: goldPct,
      direction: direction(goldPct),
      summary: goldSentence(goldPct),
    },
  ];
}

export async function getMarketSnapshot(): Promise<MarketSnapshot> {
  const r = await getRedis();
  const cached = await r.get(CACHE_KEY);
  if (cached) {
    try {
      const parsed = JSON.parse(cached) as MarketSnapshot;
      return { ...parsed, stale: false };
    } catch {
      // fall through to refresh
    }
  }
  try {
    const insights = await buildInsights();
    const snap: MarketSnapshot = {
      insights,
      fetchedAt: Date.now(),
      stale: false,
    };
    const payload = JSON.stringify(snap);
    await r.set(CACHE_KEY, payload, { EX: CACHE_TTL_SECONDS });
    // Persist a "last good" copy with no TTL as a fallback when Yahoo flakes.
    await r.set(`${CACHE_KEY}:lastGood`, payload);
    return snap;
  } catch (err) {
    console.error("[markets] live fetch failed", err);
    const stale = await r.get(`${CACHE_KEY}:lastGood`);
    if (stale) {
      try {
        return { ...(JSON.parse(stale) as MarketSnapshot), stale: true };
      } catch {
        // ignore
      }
    }
    return { insights: [], fetchedAt: Date.now(), stale: true };
  }
}

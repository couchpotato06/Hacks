"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Phase = "idle" | "playing" | "ended";

type Card = {
  id: number;
  symbol: string;
  matched: boolean;
};

type FinishResponse = {
  awarded: boolean;
  reason?: "below_threshold" | "limit_reached";
  threshold: number;
  score: number;
  awardedToday: number;
  bonusPerDay: number;
  card?: { id: string };
};

const SYMBOLS = ["🎩", "💰", "🪙", "🎲", "💎", "💼", "🎟️", "🏦"]; // 8 pairs
const MATCH_POINTS = 10;
const CLEAR_BONUS = 20;
const TIME_BONUS_CAP = 60; // seconds; faster = bigger bonus
const FLIP_BACK_MS = 800;

type Props = {
  threshold: number;
  maxReward: number;
  bonusPerDay: number;
  initialAwardedToday: number;
};

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildDeck(): Card[] {
  const pairs = SYMBOLS.flatMap((s) => [s, s]);
  return shuffle(pairs).map((symbol, i) => ({
    id: i,
    symbol,
    matched: false,
  }));
}

export function MemoryMatch({
  threshold,
  maxReward,
  bonusPerDay,
  initialAwardedToday,
}: Props) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [deck, setDeck] = useState<Card[]>(() => buildDeck());
  const [flipped, setFlipped] = useState<number[]>([]); // indices currently face-up but not matched
  const [moves, setMoves] = useState(0);
  const [matchCount, setMatchCount] = useState(0);
  const [matchPoints, setMatchPoints] = useState(0);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [finishData, setFinishData] = useState<FinishResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [awardedToday, setAwardedToday] = useState(initialAwardedToday);

  const startedAtRef = useRef<number>(0);
  const flipBackRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lockRef = useRef(false); // lock clicks during the brief mismatch flip-back

  const totalPairs = SYMBOLS.length;
  const cleared = matchCount === totalPairs;
  const timeBonus = useMemo(
    () => Math.max(0, TIME_BONUS_CAP - Math.floor(secondsElapsed)),
    [secondsElapsed],
  );
  const completeBonus = cleared ? CLEAR_BONUS : 0;
  const liveScore = matchPoints + (cleared ? completeBonus + timeBonus : 0);
  const finalScore = phase === "ended" ? matchPoints + completeBonus + timeBonus : liveScore;

  function start() {
    if (flipBackRef.current) clearTimeout(flipBackRef.current);
    setDeck(buildDeck());
    setFlipped([]);
    setMoves(0);
    setMatchCount(0);
    setMatchPoints(0);
    setSecondsElapsed(0);
    setFinishData(null);
    lockRef.current = false;
    startedAtRef.current = Date.now();
    setPhase("playing");
  }

  // Timer tick.
  useEffect(() => {
    if (phase !== "playing") return;
    tickRef.current = setInterval(() => {
      setSecondsElapsed((Date.now() - startedAtRef.current) / 1000);
    }, 250);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, [phase]);

  // When the board is cleared, finish the round and submit.
  useEffect(() => {
    if (phase !== "playing" || !cleared) return;
    if (tickRef.current) clearInterval(tickRef.current);
    const finalSecs = (Date.now() - startedAtRef.current) / 1000;
    const bonus = Math.max(0, TIME_BONUS_CAP - Math.floor(finalSecs));
    const score = matchPoints + CLEAR_BONUS + bonus;
    setSecondsElapsed(finalSecs);
    setPhase("ended");
    let cancelled = false;
    setBusy(true);
    (async () => {
      try {
        const res = await fetch("/api/game/finish", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ score }),
        });
        const data: FinishResponse = await res.json().catch(() => null);
        if (!cancelled && data) {
          setFinishData(data);
          setAwardedToday(data.awardedToday);
          if (data.awarded) router.refresh();
        }
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cleared, phase, matchPoints, router]);

  function handleClick(index: number) {
    if (phase !== "playing" || lockRef.current) return;
    if (deck[index].matched) return;
    if (flipped.includes(index)) return;
    if (flipped.length >= 2) return;

    const nextFlipped = [...flipped, index];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = nextFlipped;
      if (deck[a].symbol === deck[b].symbol) {
        // Match — bake into the deck and clear the flipped slot.
        setDeck((d) =>
          d.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c)),
        );
        setMatchCount((n) => n + 1);
        setMatchPoints((p) => p + MATCH_POINTS);
        setFlipped([]);
      } else {
        // Mismatch — show both briefly, then flip back.
        lockRef.current = true;
        flipBackRef.current = setTimeout(() => {
          setFlipped([]);
          lockRef.current = false;
        }, FLIP_BACK_MS);
      }
    }
  }

  // Cleanup pending flip-back timer on unmount.
  useEffect(
    () => () => {
      if (flipBackRef.current) clearTimeout(flipBackRef.current);
      if (tickRef.current) clearInterval(tickRef.current);
    },
    [],
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-5">
      <div className="rounded-2xl bg-white/80 border border-brand-green-darker/15 p-5">
        {/* Stats bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-6">
            <Stat label="Score" value={String(finalScore)} tone="ink" />
            <Stat
              label="Matches"
              value={`${matchCount}/${totalPairs}`}
              tone="ink"
            />
            <Stat label="Moves" value={String(moves)} tone="ink" />
            <Stat
              label="Time"
              value={`${Math.floor(secondsElapsed)}s`}
              tone={secondsElapsed > TIME_BONUS_CAP ? "red" : "ink"}
            />
          </div>
          <div>
            {phase === "playing" ? (
              <button
                onClick={() => setPhase("idle")}
                className="rounded-xl border-2 border-brand-green-darker text-brand-green-darker text-sm font-semibold px-4 py-2 hover:bg-brand-cream-soft transition"
              >
                Reset
              </button>
            ) : (
              <button
                onClick={start}
                className="rounded-xl bg-brand-green hover:bg-brand-green-dark text-white text-sm font-semibold px-4 py-2 transition"
              >
                {phase === "ended" ? "Play again" : "Start"}
              </button>
            )}
          </div>
        </div>

        {/* Board */}
        <div className="relative">
          <div className="grid grid-cols-4 gap-3 max-w-md mx-auto">
            {deck.map((card, i) => (
              <MatchTile
                key={card.id}
                symbol={card.symbol}
                faceUp={card.matched || flipped.includes(i)}
                matched={card.matched}
                onClick={() => handleClick(i)}
                disabled={phase !== "playing"}
              />
            ))}
          </div>

          {phase === "idle" && (
            <Overlay>
              <p className="display text-3xl mb-2">Ready?</p>
              <p className="text-sm text-brand-ink/70 max-w-xs text-center">
                Flip cards two at a time and find every pair. Each match{" "}
                <strong>+{MATCH_POINTS}</strong>, clearing the board{" "}
                <strong>+{CLEAR_BONUS}</strong>, finishing under {TIME_BONUS_CAP}s
                gives a time bonus.
              </p>
              <p className="text-sm text-brand-green-darker mt-3 text-center">
                Hit <strong>{threshold}+</strong> for a bonus scratch card
                (max ₹{maxReward}).
              </p>
              <button
                onClick={start}
                className="mt-4 rounded-xl bg-brand-green hover:bg-brand-green-dark text-white font-semibold px-5 py-2.5 transition"
              >
                Start playing
              </button>
            </Overlay>
          )}

          {phase === "ended" && (
            <Overlay tone="finished">
              <EndOverlay
                finalScore={finalScore}
                threshold={threshold}
                maxReward={maxReward}
                data={finishData}
                busy={busy}
                onAgain={start}
              />
            </Overlay>
          )}
        </div>
      </div>

      <aside className="rounded-2xl bg-white/80 border border-brand-green-darker/15 p-5 space-y-4">
        <div>
          <h3 className="display text-lg text-brand-ink">How scoring works</h3>
          <ul className="mt-2 space-y-1.5 text-sm text-brand-ink/80">
            <li>
              <strong>+{MATCH_POINTS}</strong> per matched pair
            </li>
            <li>
              <strong>+{CLEAR_BONUS}</strong> for clearing the board
            </li>
            <li>
              Time bonus = max(0, {TIME_BONUS_CAP} − seconds)
            </li>
          </ul>
        </div>
        <div className="rounded-xl bg-brand-cream-soft p-3">
          <p className="text-xs uppercase tracking-wider text-brand-ink/60">
            Bonus cards today
          </p>
          <p className="display text-2xl tabular-nums text-brand-green-darker mt-1">
            {awardedToday} / {bonusPerDay}
          </p>
          <p className="text-xs text-brand-ink/60 mt-1">
            Cap resets each day.
          </p>
          <Link
            href="/scratch"
            className="text-xs font-semibold text-brand-green-darker hover:underline mt-2 inline-block"
          >
            Go scratch →
          </Link>
        </div>
        <p className="hand text-brand-green-dark/80 text-base text-center">
          More Money, No problems.
        </p>
      </aside>
    </div>
  );
}

function MatchTile({
  symbol,
  faceUp,
  matched,
  onClick,
  disabled,
}: {
  symbol: string;
  faceUp: boolean;
  matched: boolean;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="relative aspect-square rounded-xl select-none disabled:cursor-not-allowed"
      style={{ perspective: "800px" }}
      aria-label={faceUp ? `Card showing ${symbol}` : "Card face down"}
    >
      <span
        className={`absolute inset-0 rounded-xl transition-transform duration-300 [transform-style:preserve-3d] ${
          faceUp ? "[transform:rotateY(180deg)]" : ""
        }`}
      >
        {/* Back face */}
        <span
          className="absolute inset-0 rounded-xl flex items-center justify-center text-brand-cream-soft [backface-visibility:hidden] shadow-[0_4px_0_rgba(0,0,0,0.18)]"
          style={{
            background:
              "linear-gradient(135deg, #1f6b3a 0%, #0f3a1e 100%)",
            border: "2px solid rgba(255,255,255,0.18)",
          }}
        >
          <span className="display text-3xl">₹</span>
        </span>
        {/* Front face */}
        <span
          className={`absolute inset-0 rounded-xl flex items-center justify-center text-4xl [backface-visibility:hidden] [transform:rotateY(180deg)] ${
            matched
              ? "bg-emerald-100 border-2 border-emerald-300"
              : "bg-brand-cream-soft border-2 border-brand-green-darker/20"
          }`}
        >
          {symbol}
        </span>
      </span>
    </button>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "ink" | "red";
}) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-brand-ink/60">{label}</p>
      <p
        className={`display text-2xl tabular-nums ${
          tone === "red" ? "text-red-600" : "text-brand-ink"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function Overlay({
  children,
  tone = "idle",
}: {
  children: React.ReactNode;
  tone?: "idle" | "finished";
}) {
  return (
    <div
      className={`absolute inset-0 flex flex-col items-center justify-center rounded-2xl backdrop-blur-sm p-4 ${
        tone === "finished" ? "bg-brand-cream-soft/85" : "bg-white/70"
      }`}
    >
      {children}
    </div>
  );
}

function EndOverlay({
  finalScore,
  threshold,
  maxReward,
  data,
  busy,
  onAgain,
}: {
  finalScore: number;
  threshold: number;
  maxReward: number;
  data: FinishResponse | null;
  busy: boolean;
  onAgain: () => void;
}) {
  return (
    <div className="text-center max-w-sm">
      <p className="display text-3xl text-brand-green-darker">Board cleared!</p>
      <p className="text-lg text-brand-ink mt-1">
        Final score: <span className="display text-2xl">{finalScore}</span>
      </p>
      {busy && (
        <p className="text-sm text-brand-ink/60 mt-2">Crediting rewards…</p>
      )}
      {data && data.awarded && (
        <div className="mt-3 rounded-xl bg-brand-green text-white p-4 shadow-lg">
          <p className="hand text-2xl">You won a bonus scratch card! 🎉</p>
          <p className="text-sm opacity-90 mt-1">
            Worth up to <strong>₹{maxReward}</strong> — head to Scratch cards to
            reveal it.
          </p>
          <Link
            href="/scratch"
            className="inline-block mt-2 rounded-lg bg-white text-brand-green-darker font-semibold px-3 py-1.5 text-sm hover:bg-brand-cream-soft transition"
          >
            Scratch now →
          </Link>
        </div>
      )}
      {data && !data.awarded && data.reason === "below_threshold" && (
        <p className="text-sm text-brand-ink/70 mt-3">
          Need <strong>{threshold}</strong> to win a card — you scored{" "}
          {finalScore}. Faster next time!
        </p>
      )}
      {data && !data.awarded && data.reason === "limit_reached" && (
        <p className="text-sm text-brand-ink/70 mt-3">
          You&apos;ve hit the daily cap of <strong>{data.bonusPerDay}</strong>{" "}
          bonus cards. Come back tomorrow.
        </p>
      )}
      <button
        onClick={onAgain}
        className="mt-4 rounded-xl bg-brand-green hover:bg-brand-green-dark text-white font-semibold px-5 py-2.5 transition"
      >
        Play again
      </button>
    </div>
  );
}

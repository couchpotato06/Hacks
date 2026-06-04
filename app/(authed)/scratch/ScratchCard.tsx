"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ScratchCard as Card } from "@/lib/db";
import { formatINR } from "@/lib/format";

type Props = {
  card: Card;
  onReveal: () => Promise<Card | null>;
  celebrate: boolean;
  paletteIndex: number;
  compact?: boolean;
  disabled?: boolean;
};

// Holographic palettes for the card face. Each is a pair used as a
// linear gradient with a contrasting accent for the inner sheen.
const PALETTES = [
  { from: "#7c3aed", via: "#db2777", to: "#f97316", accent: "#fde68a" }, // violet → pink → orange
  { from: "#0ea5e9", via: "#22d3ee", to: "#10b981", accent: "#a7f3d0" }, // sky → emerald
  { from: "#f59e0b", via: "#ef4444", to: "#ec4899", accent: "#fef3c7" }, // amber → red → pink
  { from: "#1e3a8a", via: "#7c3aed", to: "#06b6d4", accent: "#bae6fd" }, // navy → violet → cyan
  { from: "#0f766e", via: "#65a30d", to: "#facc15", accent: "#fef9c3" }, // teal → lime → yellow
  { from: "#be123c", via: "#c026d3", to: "#4338ca", accent: "#fbcfe8" }, // rose → fuchsia → indigo
];

// Threshold (0–1) of scratched area before we auto-reveal the prize.
const REVEAL_THRESHOLD = 0.45;

export function ScratchCard({
  card,
  onReveal,
  celebrate,
  paletteIndex,
  compact = false,
  disabled = false,
}: Props) {
  const palette = PALETTES[paletteIndex % PALETTES.length];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const drawingRef = useRef(false);
  const sentRef = useRef(false);
  const [revealedValue, setRevealedValue] = useState<number | null>(
    card.value,
  );
  const [revealed, setRevealed] = useState<boolean>(!!card.scratchedAt);
  const [pending, setPending] = useState(false);

  // Paint the foil overlay once on mount (only when not already scratched).
  const paintFoil = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    // Base foil
    const grad = ctx.createLinearGradient(0, 0, rect.width, rect.height);
    grad.addColorStop(0, "#cbd5e1");
    grad.addColorStop(0.4, "#94a3b8");
    grad.addColorStop(0.7, "#cbd5e1");
    grad.addColorStop(1, "#64748b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, rect.width, rect.height);

    // Diagonal foil stripes
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = "#ffffff";
    for (let x = -rect.height; x < rect.width; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + rect.height, rect.height);
      ctx.lineTo(x + rect.height + 6, rect.height);
      ctx.lineTo(x + 6, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Centered prompt
    ctx.fillStyle = "rgba(15, 23, 42, 0.65)";
    ctx.font = "600 14px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SCRATCH HERE", rect.width / 2, rect.height / 2 - 8);
    ctx.font = "500 11px Inter, system-ui, sans-serif";
    ctx.fillStyle = "rgba(15, 23, 42, 0.5)";
    ctx.fillText("drag across to reveal", rect.width / 2, rect.height / 2 + 10);

    ctx.globalCompositeOperation = "destination-out";
  }, []);

  useEffect(() => {
    if (revealed || compact) return;
    paintFoil();
    // Re-paint on resize so devicePixelRatio + width changes stay crisp.
    const ro = new ResizeObserver(() => paintFoil());
    if (canvasRef.current) ro.observe(canvasRef.current);
    return () => ro.disconnect();
  }, [paintFoil, revealed, compact]);

  // Carve a circle into the foil at the given (canvas-local) coords.
  function scratchAt(x: number, y: number) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  function pointerPos(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled || revealed) return;
    (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const { x, y } = pointerPos(e);
    scratchAt(x, y);
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || disabled || revealed) return;
    const { x, y } = pointerPos(e);
    scratchAt(x, y);
    maybeReveal();
  }

  function onPointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    drawingRef.current = false;
    if (!revealed) maybeReveal();
    (e.currentTarget as HTMLCanvasElement).releasePointerCapture?.(e.pointerId);
  }

  // Sample the canvas to estimate scratched ratio; reveal when over threshold.
  function maybeReveal() {
    if (sentRef.current || revealed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    // Sample every 8th pixel in a grid; counts cleared (alpha 0).
    let cleared = 0;
    let total = 0;
    const step = 8;
    const data = ctx.getImageData(0, 0, w, h).data;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const idx = (y * w + x) * 4 + 3;
        total++;
        if (data[idx] === 0) cleared++;
      }
    }
    const ratio = cleared / total;
    if (ratio >= REVEAL_THRESHOLD) {
      sentRef.current = true;
      doReveal();
    }
  }

  async function doReveal() {
    setPending(true);
    const updated = await onReveal();
    if (updated) {
      setRevealedValue(updated.value);
    }
    setRevealed(true);
    setPending(false);
  }

  const value = revealedValue ?? card.value;

  return (
    <div
      ref={containerRef}
      className={`relative rounded-2xl overflow-hidden select-none ${
        compact ? "aspect-[5/3]" : "aspect-[5/3]"
      } shadow-[0_18px_30px_-18px_rgba(0,0,0,0.45)] border border-white/20`}
      style={{
        background: `linear-gradient(135deg, ${palette.from} 0%, ${palette.via} 50%, ${palette.to} 100%)`,
        touchAction: "none",
      }}
    >
      {/* Glossy highlights — two layered gradients give a real "premium" look */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(115deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 40%, rgba(255,255,255,0) 60%, rgba(255,255,255,0.18) 100%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-12 -left-12 size-40 rounded-full blur-2xl"
        style={{ background: palette.accent, opacity: 0.45 }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-16 -right-12 size-52 rounded-full blur-3xl"
        style={{ background: "rgba(255,255,255,0.35)" }}
      />

      {/* Card face content */}
      <div className="absolute inset-0 flex flex-col p-4 text-white">
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-[0.18em] font-semibold opacity-90">
            Mr. Monopoly
          </span>
          <span className="text-[10px] uppercase tracking-[0.18em] font-semibold opacity-90 bg-white/15 rounded-full px-2 py-0.5 backdrop-blur-sm border border-white/20">
            Cashback
          </span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-center">
          {revealed && value !== null ? (
            <RevealedFace value={value} celebrate={celebrate} />
          ) : (
            <UnrevealedFace />
          )}
        </div>
        <div className="flex items-end justify-between text-[10px] opacity-90">
          <span>scratch & win</span>
          <span className="tabular-nums">{card.grantDate}</span>
        </div>
      </div>

      {/* Foil overlay canvas — sits on top, hidden when revealed */}
      {!revealed && !compact && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
      )}

      {/* Reveal button fallback for accessibility / clumsy fingers */}
      {!revealed && !compact && !pending && (
        <button
          onClick={() => {
            sentRef.current = true;
            doReveal();
          }}
          className="absolute bottom-2 right-2 text-[10px] font-semibold rounded-full bg-white/20 hover:bg-white/30 text-white px-2 py-1 backdrop-blur-sm border border-white/30"
        >
          Reveal
        </button>
      )}

      {celebrate && <Sparkles />}
    </div>
  );
}

function UnrevealedFace() {
  return (
    <>
      <div className="text-4xl">?</div>
      <p className="text-xs opacity-85 mt-1">₹1 – ₹5 cashback inside</p>
    </>
  );
}

function RevealedFace({
  value,
  celebrate,
}: {
  value: number;
  celebrate: boolean;
}) {
  return (
    <>
      <p className="text-[10px] uppercase tracking-widest opacity-90">
        You won
      </p>
      <p
        className={`display text-5xl font-extrabold drop-shadow ${
          celebrate ? "animate-pop" : ""
        }`}
      >
        {formatINR(value)}
      </p>
      <p className="text-xs opacity-90 mt-1">credited to balance</p>
    </>
  );
}

function Sparkles() {
  const pieces = Array.from({ length: 22 });
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((_, i) => {
        const left = (i / pieces.length) * 100;
        const delay = (i % 5) * 0.07;
        const colors = ["#fff", "#fde68a", "#fbbf24", "#fca5a5", "#bef264"];
        const c = colors[i % colors.length];
        return (
          <span
            key={i}
            className="absolute top-0 size-1.5 rounded-full animate-confetti"
            style={{ left: `${left}%`, background: c, animationDelay: `${delay}s` }}
          />
        );
      })}
    </div>
  );
}

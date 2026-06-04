"use client";

import { useEffect, useRef, useState } from "react";
import { formatINR } from "@/lib/format";

type Props = {
  initialWeeklySave: number;
};

export function WhatIfSimulator({ initialWeeklySave }: Props) {
  const [value, setValue] = useState(initialWeeklySave);
  const projected = value * 52;
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetch("/api/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ weeklySave: value }),
      });
    }, 500);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [value]);

  return (
    <div className="rounded-2xl bg-white/80 border border-brand-green-darker/15 p-5">
      <h3 className="display text-lg text-brand-ink">What-If Savings Simulator</h3>
      <p className="text-sm text-brand-ink/70 mt-1">
        Move the slider to see how weekly saving grows over a year.
      </p>
      <div className="mt-4 grid grid-cols-1 md:grid-cols-[1fr_auto_auto] gap-4 items-center">
        <input
          type="range"
          min={0}
          max={1000}
          step={10}
          value={value}
          onChange={(e) => setValue(Number(e.target.value))}
          className="w-full accent-brand-green"
        />
        <div className="text-sm">
          <p className="text-xs uppercase tracking-wider text-brand-ink/60">
            Weekly save
          </p>
          <p className="display text-2xl text-brand-ink tabular-nums">
            {formatINR(value)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wider text-brand-ink/60">
            Projected in 1 year
          </p>
          <p className="display text-2xl text-brand-green-darker tabular-nums">
            {formatINR(projected)}
          </p>
        </div>
      </div>
    </div>
  );
}

import { colorFor } from "@/lib/insights";

type Slice = { label: string; value: number };

type Props = {
  slices: Slice[];
  size?: number;
  thickness?: number;
};

export function CategoryDonut({ slices, size = 160, thickness = 22 }: Props) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const r = size / 2 - thickness / 2;
  const c = 2 * Math.PI * r;

  // Pre-compute dash + offset per slice so the JSX map stays pure.
  const arcs: { slice: Slice; dash: number; offset: number }[] = [];
  {
    let running = 0;
    for (const s of slices) {
      const dash = total === 0 ? 0 : c * (s.value / total);
      arcs.push({ slice: s, dash, offset: running });
      running += dash;
    }
  }

  if (total === 0) {
    return (
      <div
        className="flex items-center justify-center text-xs text-brand-ink/40"
        style={{ width: size, height: size }}
      >
        No spending yet
      </div>
    );
  }

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#e5dcc0"
            strokeWidth={thickness}
          />
          {arcs.map(({ slice, dash, offset }) => (
            <circle
              key={slice.label}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={colorFor(slice.label)}
              strokeWidth={thickness}
              strokeDasharray={`${dash} ${c - dash}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
            />
          ))}
        </g>
      </svg>
      <div className="absolute text-center">
        <div className="text-[10px] uppercase text-brand-ink/60 tracking-wider">
          Total
        </div>
        <div className="display text-lg tabular-nums text-brand-ink">
          ₹{total.toLocaleString("en-IN")}
        </div>
      </div>
    </div>
  );
}

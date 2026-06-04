type Props = {
  values: number[]; // oldest to newest
  height?: number;
  className?: string;
};

const PADDING = { top: 18, right: 16, bottom: 36, left: 56 };

// Round the y-axis max up to a "nice" number so ticks are readable.
function niceMax(raw: number): number {
  if (raw <= 0) return 100;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / pow; // 1..10
  let nice: number;
  if (norm <= 1) nice = 1;
  else if (norm <= 2) nice = 2;
  else if (norm <= 2.5) nice = 2.5;
  else if (norm <= 5) nice = 5;
  else nice = 10;
  return nice * pow;
}

function formatINR(n: number): string {
  if (n >= 1000) return `₹${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return `₹${Math.round(n)}`;
}

function shortDate(daysAgo: number): { day: string; date: string } {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return {
    day: d.toLocaleDateString("en-IN", { weekday: "short" }),
    date: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
  };
}

export function SpendChart({ values, height = 220, className }: Props) {
  if (values.length === 0) {
    return (
      <div
        className={`flex items-center justify-center text-sm text-brand-ink/50 ${className ?? ""}`}
        style={{ height }}
      >
        No spend data yet — add a transaction to see the chart.
      </div>
    );
  }

  const width = 640; // viewBox width; svg is responsive
  const innerW = width - PADDING.left - PADDING.right;
  const innerH = height - PADDING.top - PADDING.bottom;
  const n = values.length;

  const rawMax = Math.max(...values, 1);
  const yMax = niceMax(rawMax);
  const tickCount = 4;
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) =>
    Math.round((yMax * i) / tickCount),
  );

  const xStep = innerW / n;
  const barWidth = xStep * 0.62;

  // Label every Nth bar so the axis stays uncluttered.
  const labelEvery = n > 10 ? 3 : n > 7 ? 2 : 1;

  // Highlight the largest day with a deeper color.
  const peak = values.reduce(
    (acc, v, i) => (v > acc.v ? { v, i } : acc),
    { v: -1, i: 0 },
  );

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height={height}
      className={className}
      role="img"
      aria-label="Daily spending over the last two weeks"
    >
      {/* Y-axis grid + tick labels */}
      {ticks.map((t) => {
        const y = PADDING.top + innerH - (t / yMax) * innerH;
        return (
          <g key={t}>
            <line
              x1={PADDING.left}
              x2={width - PADDING.right}
              y1={y}
              y2={y}
              stroke="#0f3a1e"
              strokeOpacity={t === 0 ? 0.35 : 0.1}
              strokeDasharray={t === 0 ? undefined : "3 4"}
            />
            <text
              x={PADDING.left - 8}
              y={y + 4}
              textAnchor="end"
              fontSize="11"
              fill="#0f3a1e"
              opacity={0.7}
            >
              {formatINR(t)}
            </text>
          </g>
        );
      })}

      {/* Bars + X-axis labels */}
      {values.map((v, i) => {
        const x = PADDING.left + xStep * i + (xStep - barWidth) / 2;
        const h = (v / yMax) * innerH;
        const y = PADDING.top + innerH - h;
        const daysAgo = n - 1 - i;
        const { day, date } = shortDate(daysAgo);
        const isPeak = i === peak.i && v > 0;
        const showLabel = i % labelEvery === 0 || i === n - 1;
        return (
          <g key={i}>
            {/* invisible wider hit target for hover */}
            <rect
              x={PADDING.left + xStep * i}
              y={PADDING.top}
              width={xStep}
              height={innerH}
              fill="transparent"
            >
              <title>{`${date} (${day}) — ₹${v.toLocaleString("en-IN")}`}</title>
            </rect>
            <rect
              x={x}
              y={y}
              width={barWidth}
              height={Math.max(h, v > 0 ? 2 : 0)}
              rx="3"
              fill={isPeak ? "#0f3a1e" : "#1f6b3a"}
              opacity={v === 0 ? 0.18 : 1}
            />
            {showLabel && (
              <text
                x={x + barWidth / 2}
                y={height - PADDING.bottom + 14}
                textAnchor="middle"
                fontSize="10"
                fill="#0f3a1e"
                opacity={0.7}
              >
                {date}
              </text>
            )}
            {showLabel && (
              <text
                x={x + barWidth / 2}
                y={height - PADDING.bottom + 26}
                textAnchor="middle"
                fontSize="9"
                fill="#0f3a1e"
                opacity={0.45}
              >
                {day}
              </text>
            )}
          </g>
        );
      })}

      {/* Y-axis title */}
      <text
        x={14}
        y={PADDING.top + innerH / 2}
        transform={`rotate(-90 14 ${PADDING.top + innerH / 2})`}
        textAnchor="middle"
        fontSize="10"
        fill="#0f3a1e"
        opacity={0.6}
      >
        Spend (₹)
      </text>
    </svg>
  );
}

type Props = {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "green" | "red" | "gold";
};

const TONE: Record<NonNullable<Props["tone"]>, string> = {
  default: "bg-white/80 border-brand-green-darker/15 text-brand-ink",
  green: "bg-brand-green text-white border-brand-green-dark",
  red: "bg-red-50 border-red-200 text-red-900",
  gold: "bg-amber-50 border-amber-200 text-amber-900",
};

export function StatCard({ label, value, hint, tone = "default" }: Props) {
  return (
    <div className={`rounded-2xl border p-4 ${TONE[tone]}`}>
      <p className="text-xs uppercase tracking-wider opacity-70">{label}</p>
      <p className="display text-2xl mt-1 tabular-nums">{value}</p>
      {hint && <p className="text-xs opacity-70 mt-1">{hint}</p>}
    </div>
  );
}

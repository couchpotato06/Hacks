import { getCurrentUser } from "@/lib/auth";
import { listScratchCards } from "@/lib/db";
import { ScratchBoard } from "./ScratchBoard";

export const dynamic = "force-dynamic";

export default async function ScratchPage() {
  const user = (await getCurrentUser())!;
  const cards = await listScratchCards(user.id);
  return (
    <div className="p-6 sm:p-8 space-y-6">
      <header>
        <h1 className="display text-3xl text-brand-green-darker">
          Scratch &amp; Win
        </h1>
        <p className="text-brand-ink/70 mt-1">
          Three fresh cards every day. Scratch to reveal cashback between
          <strong> ₹1</strong> and <strong> ₹5</strong> — it lands straight in
          your balance as income.
        </p>
      </header>
      <ScratchBoard initial={cards} />
    </div>
  );
}

import { getCurrentUser } from "@/lib/auth";
import { listGoals } from "@/lib/db";
import { GoalsBoard } from "./GoalsBoard";

export const dynamic = "force-dynamic";

export default async function GoalsPage() {
  const user = (await getCurrentUser())!;
  const goals = await listGoals(user.id);
  return (
    <div className="p-6 sm:p-8 space-y-6">
      <header>
        <h1 className="display text-3xl text-brand-green-darker">
          Treasure Chest Goals
        </h1>
        <p className="text-brand-ink/70 mt-1">
          Save towards what you actually want. Each chest unlocks when you hit
          the target.
        </p>
      </header>
      <GoalsBoard initial={goals} />
    </div>
  );
}

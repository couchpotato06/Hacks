import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Mascot } from "../components/Mascot";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  // Use getCurrentUser (DB-backed) rather than getSession: a stale JWT whose
  // user has been deleted should be allowed to log in fresh, not bounced.
  const user = await getCurrentUser();
  if (user) redirect("/");

  return (
    <main className="brick-bg stars relative min-h-screen w-full flex items-center justify-center p-6">
      <div className="paper-panel relative w-full max-w-md p-8 sm:p-10">
        <div className="flex items-center gap-3 mb-6">
          <Mascot size={56} />
          <div>
            <h1 className="display text-2xl text-brand-green-darker leading-none">
              MR. MONOPOLY
            </h1>
            <p className="text-xs text-brand-ink/70 mt-1">Your campus money buddy</p>
          </div>
        </div>
        <LoginForm />
        <p className="hand text-center text-brand-green-dark/70 mt-6 text-lg">
          More Money, No problems.
        </p>
      </div>
    </main>
  );
}

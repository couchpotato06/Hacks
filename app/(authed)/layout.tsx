import { redirect } from "next/navigation";
import { getCurrentUser, destroySession } from "@/lib/auth";
import { SideNav } from "../components/SideNav";

export const dynamic = "force-dynamic";

export default async function AuthedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    // Cookie might be a JWT for a user that no longer exists (e.g. after a
    // db wipe). Clear it so the next /login render doesn't bounce back.
    await destroySession();
    redirect("/login");
  }

  return (
    <div className="brick-bg stars relative min-h-screen w-full">
      <div className="mx-auto max-w-7xl flex flex-col lg:flex-row">
        <SideNav username={user.username} />
        <main className="flex-1 m-4 sm:m-6 lg:ml-0">
          <div className="paper-panel overflow-hidden">{children}</div>
        </main>
      </div>
    </div>
  );
}

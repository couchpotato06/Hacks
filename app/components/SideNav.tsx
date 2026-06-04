"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Mascot } from "./Mascot";

const NAV = [
  { href: "/", label: "Dashboard", icon: HomeIcon },
  { href: "/transactions", label: "Transactions", icon: ListIcon },
  { href: "/budgets", label: "Budgets", icon: BudgetIcon },
  { href: "/goals", label: "Goals", icon: ChestIcon },
  { href: "/scratch", label: "Scratch cards", icon: ScratchIcon },
  { href: "/game", label: "Memory Match", icon: MatchIcon },
];

export function SideNav({ username }: { username: string }) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <aside className="paper-panel m-4 sm:m-6 lg:sticky lg:top-6 lg:self-start lg:w-64 lg:flex-none p-5 flex flex-col gap-4">
      <Link href="/" className="flex items-center gap-3 group">
        <Mascot size={48} />
        <div>
          <div className="display text-lg leading-none text-brand-green-darker group-hover:underline">
            MR. MONOPOLY
          </div>
          <div className="text-[11px] text-brand-ink/60 mt-0.5">
            campus money buddy
          </div>
        </div>
      </Link>
      <nav className="flex lg:flex-col gap-1 overflow-x-auto -mx-1 px-1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/"
              ? pathname === "/"
              : pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap transition ${
                active
                  ? "bg-brand-green text-white shadow-sm"
                  : "text-brand-ink/80 hover:bg-brand-cream-soft"
              }`}
            >
              <Icon className="size-4 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto pt-4 border-t border-brand-green-darker/15">
        <div className="text-xs text-brand-ink/60 mb-2">Logged in as</div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-brand-green-darker truncate">
            @{username}
          </span>
          <button
            onClick={logout}
            className="rounded-full border border-brand-green-darker/30 bg-white px-3 py-1 text-xs font-medium text-brand-green-darker hover:bg-brand-cream-soft transition"
          >
            Log out
          </button>
        </div>
      </div>
    </aside>
  );
}

function HomeIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V11z" />
    </svg>
  );
}
function ListIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" strokeLinecap="round" />
    </svg>
  );
}
function BudgetIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="M3 12a9 9 0 1 0 9-9" />
      <path d="M12 3v9l5 3" strokeLinecap="round" />
    </svg>
  );
}
function MatchIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <rect x="3" y="3" width="8" height="8" rx="1.5" />
      <rect x="13" y="3" width="8" height="8" rx="1.5" />
      <rect x="3" y="13" width="8" height="8" rx="1.5" />
      <rect x="13" y="13" width="8" height="8" rx="1.5" />
    </svg>
  );
}
function ScratchIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M7 9l4 6M9 9l4 6M11 9l4 6" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}
function ChestIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <rect x="3" y="9" width="18" height="11" rx="1.5" />
      <path d="M3 13h18" />
      <path d="M10 13v2h4v-2" />
      <path d="M5 9V7a7 7 0 0 1 14 0v2" />
    </svg>
  );
}

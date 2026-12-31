"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  ChevronsLeft,
  ClipboardList,
  FileText,
  Home,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  Plus,
  Settings,
  Sun,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { setDarkClass, setLocal, useIsDark, useLocalStorage } from "@/lib/use-local-storage";
import { logoutAction } from "@/app/login/actions";

export const OPEN_QUICK_ADD = "bizos:quick-add";
export type QuickAddDetail = {
  id?: string;
  txDate?: string;
  description?: string;
  category?: string;
  type?: "INCOME" | "EXPENSE";
  amount?: number;
  bankMode?: string;
};
/** Opens the global quick-add sheet; pass a transaction to edit it. */
export function openQuickAdd(detail?: QuickAddDetail) {
  // Queued so a tap made before the sheet has streamed in / hydrated is not lost.
  (window as QuickAddWindow).__bizosQuickAdd = detail ?? {};
  window.dispatchEvent(new CustomEvent(OPEN_QUICK_ADD, { detail }));
}
export type QuickAddWindow = Window & { __bizosQuickAdd?: QuickAddDetail };

const NAV = [
  { href: "/", label: "Dashboard", icon: Home },
  { href: "/transactions", label: "Ledger", icon: BookOpen },
  { href: "/invoices", label: "Invoices", icon: FileText },
  { href: "/estimates", label: "Estimates", icon: ClipboardList },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/habits", label: "Habits", icon: ListChecks },
  { href: "/settings", label: "Settings", icon: Settings },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function ThemeToggle({ className }: { className?: string }) {
  const dark = useIsDark();
  return (
    <button
      type="button"
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      className={cn("inline-flex size-11 items-center justify-center rounded-md hover:bg-muted", className)}
      onClick={() => setDarkClass(!dark)}
    >
      {dark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
    </button>
  );
}

function useShortcuts() {
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable=true], dialog[open]")) return;
      const k = e.key.toLowerCase();
      if (k === "n") {
        e.preventDefault();
        openQuickAdd();
      } else if (k === "i") router.push("/invoices/new");
      else if (k === "e") router.push("/estimates/new");
      else if (k === "/") {
        const s = document.querySelector<HTMLInputElement>("[data-search]");
        if (s) {
          e.preventDefault();
          s.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
}

type NavItem = (typeof NAV)[number];

/* ---- Leaves that read the URL. Each sits in <Suspense>; the fallback is the same UI with nothing highlighted. ---- */

function SidebarLinks({ path, collapsed }: { path: string | null; collapsed: boolean }) {
  return NAV.map(({ href, label, icon: Icon }) => {
    const active = path !== null && isActive(path, href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        title={collapsed ? label : undefined}
        className={cn(
          "flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
          active && "bg-primary/10 text-primary",
          collapsed && "justify-center px-0",
        )}
      >
        <Icon className="size-5 shrink-0" aria-hidden />
        {!collapsed ? label : <span className="sr-only">{label}</span>}
      </Link>
    );
  });
}
function SidebarLinksLive(props: { collapsed: boolean }) {
  return <SidebarLinks path={usePathname()} {...props} />;
}

function MobileTitle({ path }: { path: string | null }) {
  return <>{(path !== null && NAV.find((n) => isActive(path, n.href))?.label) || "Business OS"}</>;
}
function MobileTitleLive() {
  return <MobileTitle path={usePathname()} />;
}

function BottomLinks({ path, items }: { path: string | null; items: NavItem[] }) {
  return items.map((n) => <BottomLink key={n.href} {...n} active={path !== null && isActive(path, n.href)} />);
}
function BottomLinksLive({ items }: { items: NavItem[] }) {
  return <BottomLinks path={usePathname()} items={items} />;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const collapsed = useLocalStorage("sidebar") === "collapsed";
  const [moreOpen, setMoreOpen] = useState(false);
  useShortcuts();

  return (
    <div className="flex min-h-dvh">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-card md:flex",
          collapsed ? "w-[68px]" : "w-56",
        )}
      >
        <div className="flex h-14 items-center gap-2 px-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
            B
          </span>
          {!collapsed && <span className="font-semibold">Business OS</span>}
        </div>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-1 px-2">
          <button
            type="button"
            onClick={() => openQuickAdd()}
            className={cn(
              "mb-2 flex min-h-11 items-center gap-3 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:brightness-110",
              collapsed && "justify-center px-0",
            )}
            aria-label="Add income or expense (N)"
          >
            <Plus className="size-5 shrink-0" aria-hidden />
            {!collapsed && (
              <span className="flex-1 text-left">
                Add entry <kbd className="ml-1 rounded bg-white/20 px-1.5 text-xs">N</kbd>
              </span>
            )}
          </button>
          <Suspense fallback={<SidebarLinks path={null} collapsed={collapsed} />}>
            <SidebarLinksLive collapsed={collapsed} />
          </Suspense>
        </nav>
        <div className={cn("flex items-center gap-1 border-t border-border p-2", collapsed && "flex-col")}>
          <ThemeToggle />
          <form action={logoutAction}>
            <button
              type="submit"
              aria-label="Lock app"
              className="inline-flex size-11 items-center justify-center rounded-md hover:bg-muted"
            >
              <LogOut className="size-5" aria-hidden />
            </button>
          </form>
          <button
            type="button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="ml-auto inline-flex size-11 items-center justify-center rounded-md hover:bg-muted"
            onClick={() => {
              setLocal("sidebar", collapsed ? "open" : "collapsed");
            }}
          >
            <ChevronsLeft className={cn("size-5 transition-transform", collapsed && "rotate-180")} aria-hidden />
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/90 px-2 backdrop-blur md:hidden">
          <div className="flex items-center gap-2 px-2">
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              B
            </span>
            <span className="font-semibold">
              <Suspense fallback={<MobileTitle path={null} />}>
                <MobileTitleLive />
              </Suspense>
            </span>
          </div>
          <div className="flex items-center">
            <ThemeToggle />
            <button
              type="button"
              aria-label="More pages"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((o) => !o)}
              className="inline-flex size-11 items-center justify-center rounded-md hover:bg-muted"
            >
              <Menu className="size-5" aria-hidden />
            </button>
          </div>
          {moreOpen && (
            <nav
              aria-label="More"
              className="absolute right-2 top-14 z-40 w-52 rounded-xl border border-border bg-card p-1 shadow-lg"
            >
              {NAV.filter((n) => ["/estimates", "/reports", "/settings"].includes(n.href)).map(
                ({ href, label, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMoreOpen(false)}
                    className="flex min-h-11 items-center gap-3 rounded-md px-3 text-sm hover:bg-muted"
                  >
                    <Icon className="size-5" aria-hidden /> {label}
                  </Link>
                ),
              )}
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-sm hover:bg-muted"
                >
                  <LogOut className="size-5" aria-hidden /> Lock app
                </button>
              </form>
            </nav>
          )}
        </header>

        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-4 md:px-8 md:pb-10 md:pt-6">
          {children}
        </main>

        {/* Mobile bottom nav with centre FAB */}
        <nav
          aria-label="Main"
          className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 backdrop-blur md:hidden"
        >
          <ul className="grid h-16 grid-cols-5 items-center">
            <Suspense fallback={<BottomLinks path={null} items={[NAV[0], NAV[1]]} />}>
              <BottomLinksLive items={[NAV[0], NAV[1]]} />
            </Suspense>
            <li className="flex justify-center">
              <button
                type="button"
                onClick={() => openQuickAdd()}
                aria-label="Add income or expense"
                className="-mt-8 grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-background active:scale-95"
              >
                <Plus className="size-7" aria-hidden />
              </button>
            </li>
            <Suspense fallback={<BottomLinks path={null} items={[NAV[2], NAV[5]]} />}>
              <BottomLinksLive items={[NAV[2], NAV[5]]} />
            </Suspense>
          </ul>
        </nav>
      </div>
    </div>
  );
}

function BottomLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
}) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted-foreground",
          active && "text-primary",
        )}
      >
        <Icon className="size-6" aria-hidden />
        {label}
      </Link>
    </li>
  );
}

"use client";

import { useEffect, useState, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type IconSvgObject = any;
import {
  Notification03Icon, // bell
  Search01Icon,        // search — verify export name
  Menu01Icon,           // hamburger — verify export name
  Home09Icon,           // dashboard / picks
  FootballIcon,         // fixtures
  WhistleIcon,          // results
  UserGroupIcon,        // pools — verify export name
  ListOrderedIcon,      // leaderboard
  Wallet02Icon,         // wallet
  UserIcon,             // profile
  Settings01Icon,       // settings
} from "@hugeicons/core-free-icons";
import { ArrowLeftRight, LogOut, TrendingUpDown } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "../theme-toggle";
import { Avatar, AvatarFallback } from "../../components/ui/avatar";
import { Sheet, SheetContent, SheetTitle } from "../../components/ui/sheet";
import { getProfile, getWallet, getTransactions } from "../../app/lib/api/endpoints";
import type { Transaction } from "../../app/lib/mock-data";
import { clearSession } from "../../app/lib/api/session";
import { useNotifications } from "../../app/lib/notifications";
import { cn } from "../../app/lib/utils";

function formatNotifTime(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    d.getDate() === yesterday.getDate() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getFullYear() === yesterday.getFullYear();
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  if (isToday) return time;
  if (isYesterday) return `Yesterday ${time}`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + " " + time;
}

type NavIcon =
  | { kind: "huge"; icon: IconSvgObject }
  | { kind: "lucide"; Icon: typeof TrendingUpDown };

const NAV: { to: string; label: string; icon: NavIcon }[] = [
  { to: "/dashboard", label: "Dashboard", icon: { kind: "huge", icon: Home09Icon } },
  { to: "/dashboard/fixtures", label: "Fixtures", icon: { kind: "huge", icon: FootballIcon } },
  { to: "/dashboard/predict", label: "Predict", icon: { kind: "lucide", Icon: TrendingUpDown } },
  { to: "/dashboard/results", label: "Results", icon: { kind: "huge", icon: WhistleIcon } },
  { to: "/dashboard/pools", label: "Pools", icon: { kind: "huge", icon: UserGroupIcon } },
  { to: "/dashboard/leaderboard", label: "Leaderboard", icon: { kind: "huge", icon: ListOrderedIcon } },
  { to: "/dashboard/wallet", label: "Wallet", icon: { kind: "huge", icon: Wallet02Icon } },
  { to: "/dashboard/profile", label: "Profile", icon: { kind: "huge", icon: UserIcon } },
  { to: "/dashboard/settings", label: "Settings", icon: { kind: "huge", icon: Settings01Icon } },
];

function NavIconRender({ icon }: { icon: NavIcon }) {
  if (icon.kind === "lucide") {
    const { Icon } = icon;
    return <Icon size={18} strokeWidth={1.5} className="shrink-0" />;
  }
  return <HugeiconsIcon icon={icon.icon} size={18} strokeWidth={1.5} className="shrink-0" />;
}

export function AppShell({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [initials, setInitials] = useState("FP");
  const [searchQuery, setSearchQuery] = useState("");
  const searchDebounce = useRef<ReturnType<typeof setTimeout>>(null);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const { notifications, unreadCount, markAllRead } = useNotifications();
  const [showNotifications, setShowNotifications] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [walletSheetOpen, setWalletSheetOpen] = useState(false);
  const [walletTxns, setWalletTxns] = useState<Transaction[] | null>(null);
  const [walletTxnsLoading, setWalletTxnsLoading] = useState(false);
  const [totalDeposited, setTotalDeposited] = useState<number | null>(null);
  const [totalWithdrawn, setTotalWithdrawn] = useState<number | null>(null);

  function openWalletSheet() {
    setWalletSheetOpen(true);
    if (walletTxns === null && !walletTxnsLoading) {
      setWalletTxnsLoading(true);
      Promise.all([getTransactions(), getWallet()])
        .then(([txns, wallet]) => {
          setWalletTxns(txns);
          setTotalDeposited(wallet?.totalDeposited ?? 0);
          setTotalWithdrawn(wallet?.totalWithdrawn ?? 0);
        })
        .catch(() => setWalletTxns([]))
        .finally(() => setWalletTxnsLoading(false));
    }
  }

  function handleLogout() {
    clearSession();
    router.push("/login");
  }

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    let active = true;
    getProfile()
      .then((profile) => {
        if (!active) return;
        const name = profile?.firstName || profile?.username || profile?.email;
        setInitials(name ? name.slice(0, 2).toUpperCase() : "FP");
      })
      .catch(() => {
        if (active) setInitials("FP");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getWallet()
      .then((wallet) => {
        if (active) setWalletBalance(wallet.balance);
      })
      .catch(() => {
        // balance unavailable — keep null
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setSheetOpen(false);
  }, [pathname]);

  return (
    <>
      {/* Mobile sheet sidebar */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="left" className="w-64 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="px-5 py-5">
            <Link href="/" aria-label="Fantasy Predict home" onClick={() => setSheetOpen(false)}>
              <Logo className="justify-start" />
            </Link>
          </div>
          <nav className="flex-1 space-y-1 px-3">
            {NAV.map((item) => {
              const isActive = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  href={item.to}
                  onClick={() => setSheetOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  <NavIconRender icon={item.icon} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="border-t border-sidebar-border p-4 space-y-2">
            <Link
              href="/fpl"
              onClick={() => setSheetOpen(false)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <ArrowLeftRight size={16} strokeWidth={1.5} />
              Switch to Fantasy XI
            </Link>
            <ThemeToggle className="w-full justify-between" />
            <button
              onClick={() => {
                setSheetOpen(false);
                handleLogout();
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <LogOut size={16} strokeWidth={1.5} />
              Log out
            </button>
          </div>
        </SheetContent>
      </Sheet>

      <div className="min-h-screen bg-background">
        {/* Desktop sidebar — hidden on mobile */}
        <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar lg:flex">
          <div className="shrink-0 px-5 py-5">
            <Link href="/" aria-label="Fantasy Predict home">
              <Logo className="justify-start" />
            </Link>
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {NAV.map((item) => {
              const isActive = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  href={item.to}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  <NavIconRender icon={item.icon} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="shrink-0 border-t border-sidebar-border p-4 space-y-2">
            <Link
              href="/fpl"
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <ArrowLeftRight size={16} strokeWidth={1.5} />
              Switch to Fantasy XI
            </Link>
            <ThemeToggle className="w-full justify-between" />
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <LogOut size={16} strokeWidth={1.5} />
              Log out
            </button>
          </div>
        </aside>

        <div className="lg:pl-60">
          <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
            <div className="flex items-center justify-between px-5 py-3.5 lg:px-8">
              <div className="flex items-center gap-3">
                {/* Hamburger — mobile only */}
                <button
                  aria-label="Open menu"
                  onClick={() => setSheetOpen(true)}
                  className="lg:hidden"
                >
                  <Avatar className="h-9 w-9">
                    <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                </button>
                <div className="relative hidden w-full max-w-xs sm:block">
                  <HugeiconsIcon
                    icon={Search01Icon}
                    size={16}
                    strokeWidth={1.5}
                    className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (searchDebounce.current) clearTimeout(searchDebounce.current);
                      if (e.target.value.trim()) {
                        searchDebounce.current = setTimeout(() => {
                          router.push(`/dashboard/pools?q=${encodeURIComponent(e.target.value.trim())}`);
                        }, 500);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && searchQuery.trim()) {
                        if (searchDebounce.current) clearTimeout(searchDebounce.current);
                        router.push(`/dashboard/pools?q=${encodeURIComponent(searchQuery.trim())}`);
                      }
                    }}
                    placeholder="Search pools, players"
                    className="h-9 w-full rounded-xl border border-input bg-card pr-3 pl-9 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  onClick={openWalletSheet}
                  className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-sm font-semibold hover:bg-accent transition-colors"
                  aria-label="Wallet balance and history"
                >
                  <span className="text-muted-foreground">₦</span>
                  <span className="num">{walletBalance == null ? "—" : walletBalance.toLocaleString("en-NG")}</span>
                </button>
                {/* FP / FPL mode toggle — desktop only */}
                <div className="hidden lg:flex items-center rounded-xl border border-border bg-card text-xs font-semibold overflow-hidden">
                  <span className="px-3 py-1.5 bg-primary/10 text-primary">FP</span>
                  <Link href="/fpl" className="px-3 py-1.5 text-muted-foreground hover:bg-accent transition-colors">Fantasy XI</Link>
                </div>
                <div className="hidden lg:block"><ThemeToggle /></div>
                <div className="relative" ref={notifRef}>
                  <button
                    aria-label="Notifications"
                    onClick={() => {
                      setShowNotifications((prev) => !prev);
                      if (unreadCount > 0) markAllRead();
                    }}
                    className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border hover:bg-accent"
                  >
                    <HugeiconsIcon icon={Notification03Icon} size={16} strokeWidth={1.5} />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-destructive-foreground">
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </span>
                    )}
                  </button>
                  {showNotifications && (
                    <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-border bg-card shadow-lg">
                      <div className="border-b border-border px-4 py-3">
                        <p className="text-sm font-semibold">Notifications</p>
                      </div>
                      <div className="max-h-72 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                            No notifications yet
                          </p>
                        ) : (
                          notifications.slice(0, 10).map((n) => (
                            <div
                              key={n.id}
                              className={cn(
                                "border-b border-border px-4 py-3 last:border-0",
                                !n.read && "bg-primary/5",
                              )}
                            >
                              <div className="flex items-center justify-between">
                                <p className="text-sm font-semibold">{n.title}</p>
                                <span className="text-[10px] tabular-nums text-muted-foreground">
                                  {formatNotifTime(n.timestamp)}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-muted-foreground">{n.body}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <Avatar className="hidden lg:flex h-9 w-9">
                  <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                    {initials}
                  </AvatarFallback>
                </Avatar>
              </div>
            </div>
          </header>

          <main className="animate-rise px-5 pt-8 pb-24 lg:px-8 lg:pb-14">
            <div className="mx-auto max-w-7xl">
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h1 className="truncate text-2xl font-bold sm:text-3xl">{title}</h1>
                  {description && (
                    <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
                  )}
                </div>
                {actions && (
                  <div className="flex-shrink-0">{actions}</div>
                )}
              </div>
              <div className="mt-8">{children}</div>
            </div>
          </main>

          {/* Mobile bottom nav */}
          <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-border bg-background/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
            {[
              { to: "/dashboard", label: "Home", icon: Home09Icon },
              { to: "/dashboard/fixtures", label: "Scores", icon: FootballIcon },
              { to: "/dashboard/pools", label: "Pools", icon: UserGroupIcon },
              { to: "/dashboard/results", label: "My Results", icon: WhistleIcon },
              { to: "/dashboard/leaderboard", label: "Leaderboard", icon: ListOrderedIcon },
            ].map((item) => {
              const isActive = pathname === item.to || (item.to !== "/dashboard" && pathname.startsWith(item.to));
              return (
                <Link
                  key={item.to}
                  href={item.to}
                  className={cn(
                    "flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors",
                    isActive ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <HugeiconsIcon
                    icon={item.icon}
                    size={20}
                    strokeWidth={isActive ? 2 : 1.5}
                    className={cn("shrink-0", isActive && "text-primary")}
                  />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Wallet history sheet */}
      <Sheet open={walletSheetOpen} onOpenChange={setWalletSheetOpen}>
        <SheetContent side="right" className="w-80 p-0 flex flex-col">
          <SheetTitle className="sr-only">Wallet</SheetTitle>
          <div className="border-b border-border px-5 py-5">
            <p className="text-xs text-muted-foreground">Available Balance</p>
            <p className="mt-1 text-2xl font-bold num">
              ₦{walletBalance == null ? "—" : walletBalance.toLocaleString("en-NG")}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-green-500/10 px-3 py-2">
                <p className="text-[10px] font-semibold text-green-600 dark:text-green-400 uppercase tracking-wide">Total in</p>
                <p className="mt-0.5 text-sm font-bold num text-green-600 dark:text-green-400">
                  {totalDeposited == null ? "—" : `₦${totalDeposited.toLocaleString("en-NG")}`}
                </p>
              </div>
              <div className="rounded-lg bg-destructive/10 px-3 py-2">
                <p className="text-[10px] font-semibold text-destructive uppercase tracking-wide">Total out</p>
                <p className="mt-0.5 text-sm font-bold num text-destructive">
                  {totalWithdrawn == null ? "—" : `₦${totalWithdrawn.toLocaleString("en-NG")}`}
                </p>
              </div>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            <p className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Transaction History
            </p>
            {walletTxnsLoading ? (
              <div className="space-y-3 px-5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="space-y-1.5">
                      <div className="h-3.5 w-24 rounded bg-muted animate-pulse" />
                      <div className="h-3 w-16 rounded bg-muted animate-pulse" />
                    </div>
                    <div className="h-4 w-20 rounded bg-muted animate-pulse" />
                  </div>
                ))}
              </div>
            ) : walletTxns && walletTxns.length > 0 ? (
              <ul className="divide-y divide-border">
                {walletTxns.map((tx) => (
                  <li key={tx.id} className="flex items-center justify-between px-5 py-3">
                    <div>
                      <p className="text-sm font-medium">{tx.label ?? tx.type}</p>
                      <p className="text-xs text-muted-foreground">{tx.date}</p>
                    </div>
                    <div className="text-right">
                      <p className={cn("text-sm font-semibold num", tx.type === "Deposit" ? "text-green-600 dark:text-green-400" : "text-destructive")}>
                        {tx.type === "Deposit" ? "+" : "-"}₦{tx.amount.toLocaleString("en-NG")}
                      </p>
                      <p className={cn("text-[10px] font-medium", tx.status === "successful" ? "text-green-600 dark:text-green-400" : tx.status === "pending" ? "text-yellow-600 dark:text-yellow-400" : "text-destructive")}>
                        {tx.status}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-center text-sm text-muted-foreground">
                No transactions yet
              </p>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
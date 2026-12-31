"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { Skeleton } from "../../components/ui/skeleton";
import { PickCard } from "../../components/app/pick-card";
import { usePickEditor } from "../../components/app/use-pick-editor";
import { formatNaira, type Match } from "../lib/mock-data";
import {
  getGlobalLeaderboard,
  getMatches,
  getProfile,
  getUserCompetitions,
  getWallet,
  type PlatformBoardRow,
} from "../lib/api/endpoints";
import { getPlayerProfile, type PlayerProfile } from "../lib/api/match-page";
import { pointsLabel } from "../lib/points";

/** Each section loads on its own: undefined = loading, null = could not load. */
type Loaded<T> = T | null | undefined;

type Fixtures = { matchday: string | null; matches: Match[] };

const kickoffText = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** The next matchday of the competition the Predict screen opens on. */
async function loadFixtures(): Promise<Fixtures> {
  const comps = await getUserCompetitions();
  const comp =
    comps.find((c) => c.code === "PL" || c.name === "Premier League") ?? comps.find((c) => c.default) ?? comps[0];
  if (!comp) return { matchday: null, matches: [] };

  const upcoming = (await getMatches(comp._id))
    .filter((m) => m.id && m.home && m.away && m.status === "upcoming")
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  const numbers = upcoming.map((m) => Number(m.matchday)).filter((n) => n > 0);
  const next = numbers.length ? String(Math.min(...numbers)) : null;
  return {
    matchday: next,
    matches: upcoming
      .filter((m) => next === null || String(m.matchday) === next)
      .map((m) => ({ ...m, competitionName: comp.name })),
  };
}

/** One of the three headline numbers. Sized so a large balance still fits on a phone. */
function Figure({ label, value, tone, href }: { label: string; value: string; tone?: string; href?: string }) {
  const box = "flex min-w-0 flex-col justify-between gap-2 rounded-2xl border bg-card p-3 shadow-[var(--shadow-card)] sm:p-5";
  const body = (
    <>
      <span className="text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase sm:text-xs">{label}</span>
      <span className={`num truncate font-display text-lg font-bold sm:text-2xl ${tone ?? ""}`}>{value}</span>
    </>
  );
  return href ? (
    <Link href={href} className={`${box} transition-colors hover:bg-accent`}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

function SectionHeading({ title, href, link }: { title: string; href: string; link: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <Link href={href} className="shrink-0 text-sm font-semibold text-primary underline-offset-4 hover:underline">
        {link}
      </Link>
    </div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return <Card className="p-5 text-center text-sm text-muted-foreground">{children}</Card>;
}

const failed = <Note>Couldn&apos;t load this. Refresh the page to try again.</Note>;

export default function DashboardPage() {
  const [name, setName] = useState("");
  const [balance, setBalance] = useState<Loaded<number>>(undefined);
  const [fixtures, setFixtures] = useState<Loaded<Fixtures>>(undefined);
  const [player, setPlayer] = useState<Loaded<PlayerProfile>>(undefined);
  const [top, setTop] = useState<Loaded<PlatformBoardRow[]>>(undefined);
  const { picks, setPicks, cardProps, dialogs } = usePickEditor(fixtures?.matches ?? []);

  useEffect(() => {
    let active = true;
    const when = <T,>(request: Promise<T>, done: (value: T | null) => void) =>
      request.then(
        (value) => active && done(value),
        () => active && done(null),
      );

    when(getProfile(), (profile) => {
      if (!profile?._id) return setPlayer(null);
      setName(profile.firstName || profile.username || "");
      when(getPlayerProfile(profile._id), setPlayer);
    });
    when(getWallet(), (wallet) => setBalance(wallet ? (wallet.balance ?? 0) : null));
    when(getGlobalLeaderboard(1, 3), (data) => setTop(data ? data.board.slice(0, 3) : null));
    when(loadFixtures(), (data) => {
      setFixtures(data);
      const saved: Parameters<typeof setPicks>[0] = {};
      for (const m of data?.matches ?? []) {
        const pick = m.prediction?.[0];
        if (!pick?.outcome?.includes("-")) continue;
        const [home, away] = pick.outcome.split("-");
        saved[m.id] = { home, away, saved: pick.outcome, lockedAt: pick.lockedAt };
      }
      setPicks(saved);
    });
    return () => {
      active = false;
    };
  }, [setPicks]);

  const matches = fixtures?.matches ?? [];
  const left = matches.filter((m) => !picks[m.id]?.saved);
  // Unpicked matches first, so the three cards are the ones that need attention.
  const nextThree = [...matches.filter((m) => !m.prediction?.[0]), ...matches.filter((m) => m.prediction?.[0])]
    .slice(0, 3)
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  const results = player?.recent.filter((r) => r.score).slice(0, 3) ?? [];
  const skeleton = <Skeleton className="h-28 w-full rounded-2xl" />;

  return (
    <AppShell title={name ? `Welcome back, ${name}` : "Welcome back"} description="Your picks, points and positions.">
      {/* Your numbers */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Figure
          label="Points"
          value={player === undefined ? "…" : (player?.stats.points.toLocaleString() ?? "—")}
          tone="text-primary"
        />
        <Figure
          label="Global rank"
          value={player === undefined ? "…" : player?.ranks.global ? `#${player.ranks.global.rank}` : "—"}
          tone="text-gold"
          href="/dashboard/leaderboard"
        />
        <Figure
          label="Wallet"
          value={balance === undefined ? "…" : balance === null ? "—" : formatNaira(balance)}
          href="/dashboard/wallet"
        />
      </div>

      {/* Picks needed and the next matches */}
      <section className="mt-8 grid gap-4">
        <SectionHeading
          title={fixtures?.matchday ? `Matchday ${fixtures.matchday}` : "Next matches"}
          href="/dashboard/predict"
          link="All picks"
        />
        {fixtures === undefined ? (
          skeleton
        ) : fixtures === null ? (
          failed
        ) : matches.length === 0 ? (
          <Note>No upcoming matches right now.</Note>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4">
              <div>
                <p className="font-semibold">
                  {left.length === 0 ? "All picks are in" : `${left.length} ${left.length === 1 ? "pick" : "picks"} left`}
                </p>
                <p className="text-xs text-muted-foreground">First match {kickoffText(matches[0].kickoff)}</p>
              </div>
              <Button asChild size="sm" className="bg-gold text-navy hover:bg-gold/90">
                <Link href="/dashboard/predict">{left.length === 0 ? "View picks" : "Make picks"}</Link>
              </Button>
            </div>
            <div className="grid gap-3 lg:grid-cols-3">
              {nextThree.map((match) => (
                <PickCard
                  key={match.id}
                  {...cardProps(match)}
                  time={kickoffText(match.kickoff)}
                  detailsHref={`/dashboard/match/${match.id}`}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* Latest results */}
      <section className="mt-8 grid gap-4">
        <SectionHeading title="Latest results" href="/dashboard/results" link="All results" />
        {player === undefined ? (
          skeleton
        ) : player === null ? (
          failed
        ) : results.length === 0 ? (
          <Note>Your results show here once a match you picked has finished.</Note>
        ) : (
          <Card className="gap-0 divide-y divide-border p-0">
            {results.map((r) => (
              <Link
                key={r.matchId}
                href={`/dashboard/match/${r.matchId}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 text-sm hover:bg-muted/50"
              >
                <span className="truncate font-medium">
                  {r.home} <span className="num font-bold">{r.score!.replace("-", " - ")}</span> {r.away}
                </span>
                <span className="text-right font-bold">{r.point != null ? pointsLabel(r.point) : "Pending"}</span>
                <span className="num text-xs text-muted-foreground">You picked {r.pick.replace("-", " - ")}</span>
                <span className="num text-right text-xs text-muted-foreground">
                  {r.point != null ? `${r.point} points` : ""}
                </span>
              </Link>
            ))}
          </Card>
        )}
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        {/* My pools */}
        <section className="grid content-start gap-4">
          <SectionHeading title="My open pools" href="/dashboard/pools" link="All pools" />
          {player === undefined ? (
            skeleton
          ) : player === null ? (
            failed
          ) : player.ranks.pools.length === 0 ? (
            <Note>You are not in an open pool right now.</Note>
          ) : (
            <Card className="gap-0 divide-y divide-border p-0">
              {player.ranks.pools.map((pool) => (
                <Link
                  key={pool.poolId}
                  href={`/dashboard/pools/${pool.poolId}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-muted/50"
                >
                  <span className="truncate font-semibold">{pool.name}</span>
                  <span className="num shrink-0 text-right text-muted-foreground">
                    {pool.scored === false ? (
                      "No points yet"
                    ) : (
                      <>
                        <span className="font-bold text-foreground">
                          #{pool.rank} of {pool.total}
                        </span>
                        {pool.points != null && <span className="block text-xs">{pool.points} points</span>}
                      </>
                    )}
                  </span>
                </Link>
              ))}
            </Card>
          )}
        </section>

        {/* Top players */}
        <section className="grid content-start gap-4">
          <SectionHeading title="Top players" href="/dashboard/leaderboard" link="Leaderboard" />
          {top === undefined ? (
            skeleton
          ) : top === null ? (
            failed
          ) : (
            <Card className="gap-0 divide-y divide-border p-0">
              {top.map((row) => (
                <Link
                  key={row.entityId}
                  href={`/dashboard/players/${row.entityId}`}
                  className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-sm hover:bg-muted/50"
                >
                  <span className="num font-bold text-muted-foreground">{row.rank}</span>
                  <span className="truncate font-semibold">{row.name}</span>
                  <span className="num font-bold">{row.totalPoints}</span>
                </Link>
              ))}
            </Card>
          )}
        </section>
      </div>

      {dialogs}
    </AppShell>
  );
}

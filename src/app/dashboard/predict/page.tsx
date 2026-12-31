"use client";

import { Suspense, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { Card } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { PickCard, type PickState } from "../../../components/app/pick-card";
import { usePickEditor } from "../../../components/app/use-pick-editor";
import { PickSummary } from "../../../components/app/pick-summary";
import { pointsLabel } from "../../lib/points";
import { Skeleton } from "../../../components/ui/skeleton";
import { TeamCrest } from "../../../components/app/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import type { Match } from "../../lib/mock-data";
import { getMatches, getMatchScores, getPool, getUserCompetitions, type UserCompetition } from "../../lib/api/endpoints";

function formatKickoff(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${days[d.getDay()]}, ${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} · ${time}`;
}

const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

type UpcomingMatch = Match & { kickoffAt?: string };

function LoadingSkeleton() {
  return (
    <AppShell title="Predictions" description="Loading fixtures…">
      <div className="mt-4 grid gap-5">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-2xl border bg-card p-5 shadow-[var(--shadow-card)]">
            <Skeleton className="h-3 w-36" />
            <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-5 w-5 rounded-full" />
              <Skeleton className="h-5 w-32 justify-self-end" />
            </div>
            <Skeleton className="mt-5 h-10 w-full" />
          </div>
        ))}
      </div>
    </AppShell>
  );
}

/** Matches still open in a matchday, earliest first. */
const upcomingOf = (matches: Match[]): UpcomingMatch[] =>
  (matches as UpcomingMatch[])
    .filter((m) => m.status === "upcoming")
    .sort((a, b) => (a.kickoffAt ?? "").localeCompare(b.kickoffAt ?? ""));

function ResultCard({ match }: { match: Match }) {
  const backendPoints = match.prediction?.[0]?.point;
  const scoringResult =
    backendPoints != null
      ? ({
          points: backendPoints,
          label: pointsLabel(backendPoints),
          description: "",
        })
      : null;

  return (
    <Card className="gap-0 p-5 shadow-[var(--shadow-card)]">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="truncate text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          {match.competitionName ?? match.competition}
        </p>
        <span className="num shrink-0 text-xs font-semibold text-muted-foreground">
          {match.kickoff}
        </span>
      </div>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <TeamCrest short={match.homeShort} crest={match.homeCrest} />
          <span className="truncate text-sm font-semibold">{match.home}</span>
        </div>
        <span className="text-xs font-bold text-muted-foreground">
          {match.score ? `${match.score.home} - ${match.score.away}` : "v"}
        </span>
        <div className="flex min-w-0 items-center justify-end gap-3">
          <span className="truncate text-sm font-semibold">{match.away}</span>
          <TeamCrest short={match.awayShort} crest={match.awayCrest} />
        </div>
      </div>
      <div className="mt-3">
        {scoringResult ? (
          <p className="text-sm">
            <span className="font-medium">You earned: </span>
            <span className="font-bold text-primary">{scoringResult.points} points</span>
            <span className="text-muted-foreground"> ({scoringResult.label})</span>
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">No prediction submitted</p>
        )}
        <Link href={`/dashboard/match/${match.id}`} className="mt-2 inline-block text-xs font-semibold text-primary">
          Match details
        </Link>
      </div>
    </Card>
  );
}

function PredictContent() {
  const searchParams = useSearchParams();
  const poolId = searchParams.get("pool") ?? undefined;

  const [compMatches, setCompMatches] = useState<Record<string, Match[]>>({});
  const [loading, setLoading] = useState(true);
  const [competitions, setCompetitions] = useState<UserCompetition[]>([]);
  const [selectedCompetition, setSelectedCompetition] = useState<string>("");
  // How many matchdays are on screen; reaching the bottom adds the next one.
  const [shown, setShown] = useState(1);
  const moreRef = useRef<HTMLDivElement>(null);
  const [poolInfo, setPoolInfo] = useState<{ name: string; competitionId?: string } | null>(null);

  const compNameMap = useRef<Map<string, string>>(new Map());
  const { picks, setPicks, cardProps, dialogs } = usePickEditor(Object.values(compMatches).flat());

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [comps, pool] = await Promise.all([
          getUserCompetitions().catch(() => []),
          poolId ? getPool(poolId).catch(() => null) : Promise.resolve(null),
        ]);
        if (!active) return;
        setCompetitions(comps);
        const map = new Map<string, string>();
        comps.forEach((c) => map.set(c._id, c.name));
        compNameMap.current = map;
        if (pool) setPoolInfo({ name: pool.name, competitionId: pool.competitionId });
        if (comps.length > 0) {
          // Inside a pool you can only predict that pool's competition.
          const poolComp = pool?.competitionId ? comps.find((c) => c._id === pool.competitionId) : undefined;
          const defaultComp =
            poolComp ??
            comps.find((c) => c.name === "Premier League" || c.code === "PL") ??
            comps.find((c) => c.default) ??
            comps[0];
          setSelectedCompetition(defaultComp._id);
        }
      } catch {
        // continue without competition filter
      }
    }
    load();
    return () => { active = false; };
  }, [poolId]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (competitions.length === 0) return;
      setLoading(true);
      try {
        const perComp = await Promise.all(
          competitions.map(async (c) => {
            const [matchData, scoreData] = await Promise.all([
              getMatches(c._id, undefined, { pool: poolId }).catch(() => []),
              getMatchScores(c._id, poolId).catch(() => []),
            ]);

            const scoreMap = new Map<string, { home: number; away: number }>();
            const scorePredictionMap = new Map<string, NonNullable<Match["prediction"]>>();
            for (const s of scoreData) {
              if (s.id && s.home && s.away) {
                if (s.score) scoreMap.set(s.id, s.score);
                if (s.prediction) scorePredictionMap.set(s.id, s.prediction);
              }
            }

            const enriched = matchData
              .filter((m) => m && m.id && m.home && m.away)
              .map((m) => ({
                ...m,
                competitionName: compNameMap.current.get(m.competition) ?? m.competition,
                kickoff: formatKickoff(m.kickoff),
                kickoffAt: m.kickoff,
                score: scoreMap.get(m.id) ?? m.score,
                prediction: scorePredictionMap.get(m.id) ?? m.prediction,
                status: (scoreMap.has(m.id) && m.status !== "live")
                  ? ("finished" as const)
                  : m.status,
              }));

            for (const s of scoreData) {
              if (s.id && s.home && s.away && !enriched.some((m) => m.id === s.id)) {
                enriched.push({
                  ...s,
                  score: s.score,
                  prediction: s.prediction,
                  competitionName: c.name,
                  kickoff: formatKickoff(s.kickoff),
                  kickoffAt: s.kickoff,
                  status: "finished" as const,
                });
              }
            }

            return { compId: c._id, matches: enriched };
          }),
        );
        if (!active) return;

        const byComp: Record<string, Match[]> = {};
        for (const entry of perComp) {
          byComp[entry.compId] = entry.matches;
        }
        setCompMatches(byComp);

        const newPicks: Record<string, PickState> = {};
        for (const entry of perComp) {
          for (const m of entry.matches) {
            const pred = m.prediction?.[0];
            if (!pred?.outcome?.includes("-")) continue;
            const [home, away] = pred.outcome.split("-");
            newPicks[m.id] = { home, away, saved: pred.outcome, lockedAt: pred.lockedAt };
          }
        }
        setPicks(newPicks);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Unable to load fixtures");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [competitions, poolId, setPicks]);

  const allMatches = selectedCompetition ? (compMatches[selectedCompetition] ?? []) : [];

  const matchdays = (() => {
    const dayMap = new Map<string, Match[]>();
    for (const m of allMatches) {
      const key = m.matchday ?? "unknown";
      if (!dayMap.has(key)) dayMap.set(key, []);
      dayMap.get(key)!.push(m);
    }
    return [...dayMap.entries()].sort(([a], [b]) => {
      const na = parseInt(a) || 0;
      const nb = parseInt(b) || 0;
      return na - nb;
    });
  })();

  const matchdayEntries = matchdays.filter(([, matches]) =>
    matches.some((m) => m.status === "upcoming"),
  );

  const currentMatchdayEntry = matchdayEntries[0] ?? null;
  const matchdayLabel = currentMatchdayEntry ? currentMatchdayEntry[0] : null;
  const upcoming = upcomingOf(currentMatchdayEntry?.[1] ?? []);
  const visibleMatchdays = matchdayEntries.slice(0, shown);
  const hasMore = shown < matchdayEntries.length;

  useEffect(() => {
    const node = moreRef.current;
    if (!node || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) setShown((n) => n + 1);
      },
      { rootMargin: "0px 0px 150px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
    // Re-observe after each load, so a short matchday that leaves the marker on screen loads the next.
  }, [hasMore, shown, loading, selectedCompetition]);

  const completed = upcoming.filter((m) => picks[m.id]?.saved).length;
  const progress = upcoming.length > 0 ? (completed / upcoming.length) * 100 : 0;

  return (
    <AppShell
      title={matchdayLabel ? `Matchday ${matchdayLabel}` : "Predictions"}
      description="Your pick saves itself. Change it until kickoff, or lock it to make it final."
    >
      {competitions.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Select
            value={selectedCompetition}
            onValueChange={(value) => {
              setSelectedCompetition(value);
              setShown(1);
            }}
            disabled={Boolean(poolId && poolInfo?.competitionId)}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="All competitions" />
            </SelectTrigger>
            <SelectContent>
              {competitions.map((c) => (
                <SelectItem key={c._id} value={c._id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <Card className="mb-6 border-primary/30 bg-primary/5 p-5 shadow-[var(--shadow-card)]">
        <p className="text-sm font-semibold">
          {poolId ? `Predicting for ${poolInfo?.name ? `"${poolInfo.name}"` : "this pool"}` : "One prediction, counted everywhere"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          You predict each match once. The same pick counts on the leaderboards and in every pool you
          are in, so you never have to predict the same game twice.
        </p>
        {!poolId && (
          <Button asChild className="mt-3" size="sm" variant="outline">
            <Link href="/dashboard/pools">Browse pools</Link>
          </Button>
        )}
      </Card>

      <Card className="gap-0 p-5 shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold">Progress</span>
          <span className="num text-muted-foreground">
            {completed} of {upcoming.length} picked
          </span>
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </Card>

      <div className="mt-6 grid gap-5">
        {loading ? (
          Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="rounded-2xl border bg-card p-5 shadow-[var(--shadow-card)]">
              <Skeleton className="h-3 w-36" />
              <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-5 w-5 rounded-full" />
                <Skeleton className="h-5 w-32 justify-self-end" />
              </div>
              <Skeleton className="mt-5 h-10 w-full" />
            </div>
          ))
        ) : visibleMatchdays.length > 0 ? (
          <>
            {visibleMatchdays.map(([matchday, matches]) => {
              const open = upcomingOf(matches);
              const finished = matches.filter((m) => m.status === "finished");
              const byDay = new Map<string, UpcomingMatch[]>();
              for (const m of open) {
                const day = m.kickoffAt ? dayOf(m.kickoffAt) : "Date to be confirmed";
                byDay.set(day, [...(byDay.get(day) ?? []), m]);
              }
              return (
                <section key={matchday} className="grid gap-3">
                  <div className="flex items-center justify-between gap-3 border-b border-border pb-2">
                    <h2 className="text-base font-bold">
                      {matchday === "unknown" ? "Other fixtures" : `Matchday ${matchday}`}
                    </h2>
                    {matchday !== "unknown" && (
                      <PickSummary matchday={matchday} competition={selectedCompetition} matches={matches} picks={picks} />
                    )}
                  </div>
                  {[...byDay].map(([day, dayMatches]) => (
                    <div key={day} className="grid gap-3">
                      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">{day}</h3>
                      <div className="grid gap-3 lg:grid-cols-2">
                        {dayMatches.map((match) => (
                          <PickCard
                            key={match.id}
                            {...cardProps(match)}
                            time={match.kickoffAt ? timeOf(match.kickoffAt) : match.kickoff}
                            detailsHref={`/dashboard/match/${match.id}`}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                  {finished.length > 0 && (
                    <div className="grid gap-3">
                      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Results</h3>
                      {finished.map((match) => (
                        <ResultCard key={match.id} match={match} />
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
            {hasMore && <div ref={moreRef} className="h-1" />}
          </>
        ) : (
          <Card className="p-6 text-center shadow-[var(--shadow-card)]">
            <p className="text-sm font-semibold">No upcoming fixtures</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Predictions open when the next matchday is announced.
            </p>
          </Card>
        )}
      </div>

      {dialogs}
    </AppShell>
  );
}

export default function PredictPage() {
  return (
    <Suspense fallback={<LoadingSkeleton />}>
      <PredictContent />
    </Suspense>
  );
}

"use client";

import { useEffect, useState, useMemo } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { Card } from "../../../components/ui/card";
import { Accordion } from "../../../components/ui/accordion";
import { WeekResults } from "../../../components/app/week-results";
import { Skeleton } from "../../../components/ui/skeleton";
import { StatCard } from "../../../components/app/card";
import type { Match } from "../../lib/mock-data";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../../components/ui/select";
import { getMatchScores, getUserCompetitions, type UserCompetition } from "../../lib/api/endpoints";

function formatKickoff(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${days[d.getDay()]}, ${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} · ${time}`;
}

const PRIORITY_COMPETITIONS = ["Champions League", "Premier League", "La Liga"];

function prioritizeCompetitions(comps: UserCompetition[]): UserCompetition[] {
  const rest = comps.filter(
    (c) => !PRIORITY_COMPETITIONS.some(
      (name) => c.name.toLowerCase().includes(name.toLowerCase()),
    ),
  );
  const priority = PRIORITY_COMPETITIONS
    .map((name) => comps.find(
      (c) => c.name.toLowerCase().includes(name.toLowerCase()) || c.code?.toLowerCase() === name.toLowerCase(),
    ))
    .filter((c): c is UserCompetition => !!c);
  return [...priority, ...rest];
}

export default function ResultsPage() {
  const [allMatches, setAllMatches] = useState<Match[]>([]);
  const [competitions, setCompetitions] = useState<UserCompetition[]>([]);
  const [selectedCompetition, setSelectedCompetition] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const compNameMap = useState(() => new Map<string, string>())[0];

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const comps = await getUserCompetitions().catch(() => []);
        const prioritized = prioritizeCompetitions(comps ?? []);
        prioritized.forEach((c) => compNameMap.set(c._id, c.name));
        if (active) {
          setCompetitions(prioritized);
          // One competition at a time, so its matchday numbers don't mix with another's.
          setSelectedCompetition(
            (prioritized.find((c) => c.code === "PL" || c.name === "Premier League") ?? prioritized[0])?._id ?? "",
          );
        }

        const allScoresData = await Promise.all(
          prioritized.map(async (c) => {
            const scores = await getMatchScores(c._id).catch(() => []);
            return scores.map((m) => ({ ...m, competition: c._id }));
          }),
        );

        if (!active) return;

        const allS = allScoresData.flat()
          .filter((m) => m && m.id && m.home && m.away)
          .map((m) => ({
            ...m,
            competitionName: compNameMap.get(m.competition) ?? m.competition,
            kickoff: formatKickoff(m.kickoff),
            kickoffAt: m.kickoff,
          }));

        setAllMatches(allS);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Unable to load your results");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  const matchesWithPredictions = useMemo(
    () => allMatches.filter((m) => m.prediction && m.prediction.length > 0 && m.prediction[0].outcome),
    [allMatches],
  );

  const filteredMatches = useMemo(
    () => matchesWithPredictions.filter((m) => m.competition === selectedCompetition),
    [matchesWithPredictions, selectedCompetition],
  );

  // Newest matchday first, judged by when its matches were played.
  const gameWeeks = useMemo(() => {
    const weeks = new Map<string, (Match & { kickoffAt?: string })[]>();
    for (const m of filteredMatches) {
      const key = m.matchday ?? "unknown";
      weeks.set(key, [...(weeks.get(key) ?? []), m]);
    }
    for (const matches of weeks.values()) matches.sort((a, b) => (a.kickoffAt ?? "").localeCompare(b.kickoffAt ?? ""));
    const latest = (matches: { kickoffAt?: string }[]) => matches[matches.length - 1]?.kickoffAt ?? "";
    return [...weeks.entries()].sort(([, a], [, b]) => latest(b).localeCompare(latest(a)));
  }, [filteredMatches]);

  const totalPoints = filteredMatches.reduce((sum, m) => sum + (m.prediction?.[0]?.point ?? 0), 0);
  const competitionName = competitions.find((c) => c._id === selectedCompetition)?.name ?? "";

  return (
    <AppShell title="My Results" description="Your picks and points, week by week. Tap a matchday to open it.">
      {/* Competition filter */}
      {competitions.length > 1 && (
        <div className="mb-4 flex items-center gap-3">
          <Select value={selectedCompetition} onValueChange={setSelectedCompetition}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Competition" />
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

      {/* Stats summary */}
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="gap-0 p-5 shadow-[var(--shadow-card)]">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-3 h-7 w-28" />
            </Card>
          ))
        ) : (
          <>
            <StatCard label="Total points" value={String(totalPoints)} accent="primary" hint={competitionName} />
            <StatCard
              label="Predictions made"
              value={String(filteredMatches.length)}
              hint="This competition"
            />
            <StatCard
              label="Game weeks played"
              value={String(gameWeeks.length)}
              accent="gold"
              hint="With at least 1 prediction"
            />
          </>
        )}
      </div>

      {/* One folded row per matchday */}
      {loading ? (
        <div className="grid gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-2xl" />
          ))}
        </div>
      ) : gameWeeks.length > 0 ? (
        <Accordion key={selectedCompetition} type="multiple" defaultValue={[gameWeeks[0][0]]} className="grid gap-3">
          {gameWeeks.map(([matchday, matches]) => (
            <WeekResults key={matchday} matchday={matchday} matches={matches} />
          ))}
        </Accordion>
      ) : (
        <Card className="p-6 text-center shadow-[var(--shadow-card)]">
          <p className="text-sm font-semibold">No predictions yet</p>
          <p className="mt-1 text-xs text-muted-foreground">Start predicting to see your results here.</p>
        </Card>
      )}
    </AppShell>
  );
}

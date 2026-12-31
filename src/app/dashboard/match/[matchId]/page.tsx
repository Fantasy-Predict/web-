"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, MapPin } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Card } from "../../../../components/ui/card";
import { Button } from "../../../../components/ui/button";
import { Skeleton } from "../../../../components/ui/skeleton";
import { TeamCrest } from "../../../../components/app/card";
import { PickCard } from "../../../../components/app/pick-card";
import { usePickEditor } from "../../../../components/app/use-pick-editor";
import {
  getMatchDetails,
  getMatchPoolPicks,
  type FormResult,
  type MatchDetails,
  type PoolPicks,
} from "../../../lib/api/match-page";
import type { Match } from "../../../lib/mock-data";
import { pointsLabel } from "../../../lib/points";
import { cn } from "../../../lib/utils";

const shortCode = (name: string) => name.slice(0, 3).toUpperCase();

function toCardMatch(data: MatchDetails): Match {
  const { match } = data;
  return {
    id: match._id,
    competition: match.competition,
    competitionName: match.competitionName,
    home: match.homeTeam.name,
    away: match.awayTeam.name,
    homeShort: shortCode(match.homeTeam.shortName || match.homeTeam.name),
    awayShort: shortCode(match.awayTeam.shortName || match.awayTeam.name),
    homeCrest: match.homeTeam.crest,
    awayCrest: match.awayTeam.crest,
    kickoff: match.date,
    status: "upcoming",
  };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="gap-0 p-4 shadow-[var(--shadow-card)]">
      <h2 className="mb-3 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">{title}</h2>
      {children}
    </Card>
  );
}

function FormSquares({ form }: { form: FormResult[] }) {
  if (!form.length) return <span className="text-xs text-muted-foreground">No games yet</span>;
  return (
    <span className="flex gap-1">
      {form.map((r, i) => (
        <span
          key={i}
          className={cn(
            "flex size-6 items-center justify-center rounded text-[11px] font-bold text-white",
            r === "W" ? "bg-success" : r === "L" ? "bg-destructive" : "bg-muted-foreground",
          )}
        >
          {r}
        </span>
      ))}
    </span>
  );
}

function Form({ data }: { data: MatchDetails }) {
  if (!data.homeForm && !data.awayForm) return null;
  const sides = [
    { team: data.match.homeTeam, id: data.homeTeamId, form: data.homeForm },
    { team: data.match.awayTeam, id: data.awayTeamId, form: data.awayForm },
  ];
  return (
    <Section title="Last six results">
      <div className="grid gap-4">
        {sides.map(({ team, id, form }) => {
          const row = data.table?.find((r) => r.teamId === id);
          return (
            <div key={team.name} className="grid gap-1.5">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate font-semibold">{team.shortName || team.name}</span>
                {row && (
                  <span className="num shrink-0 text-xs text-muted-foreground">
                    P{row.played} · W{row.won} · D{row.draw} · L{row.lost}
                  </span>
                )}
              </div>
              <FormSquares form={form ?? []} />
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function WhatPlayersThink({ data }: { data: MatchDetails }) {
  const c = data.community;
  const home = data.match.homeTeam.shortName || data.match.homeTeam.name;
  const away = data.match.awayTeam.shortName || data.match.awayTeam.name;
  return (
    <Section title="What players think">
      {c.status === "shown" ? (
        <>
          <div className="flex h-3 overflow-hidden rounded-full bg-muted">
            <span className="bg-primary" style={{ width: `${c.home}%` }} />
            <span className="bg-muted-foreground" style={{ width: `${c.draw}%` }} />
            <span className="bg-gold" style={{ width: `${c.away}%` }} />
          </div>
          <div className="num mt-2 grid grid-cols-3 text-xs">
            <span className="truncate font-semibold text-primary">{home} {c.home}%</span>
            <span className="text-center font-semibold text-muted-foreground">Draw {c.draw}%</span>
            <span className="truncate text-right font-semibold text-gold">{away} {c.away}%</span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Based on {c.total} picks.</p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          {c.status === "lock-first"
            ? "Lock your pick to see what other players think."
            : c.status === "after-kickoff"
              ? "You are in a paid pool, so this shows from kickoff."
              : "Not enough picks yet."}
        </p>
      )}
    </Section>
  );
}

function PoolPicksSection({ pools }: { pools: PoolPicks[] }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!pools.length) return null;
  return (
    <Section title="Pool picks">
      <div className="grid gap-2">
        {pools.map((pool) => (
          <div key={pool.poolId} className="grid gap-2">
            <Button
              variant="outline"
              className="justify-between"
              aria-expanded={open === pool.poolId}
              onClick={() => setOpen(open === pool.poolId ? null : pool.poolId)}
            >
              <span className="truncate">{pool.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{pool.paid ? "Paid" : "Free"}</span>
            </Button>
            {open === pool.poolId && (
              <ul className="divide-y divide-border text-sm">
                {pool.players.map((p) => (
                  <li key={p.userId} className="flex items-center justify-between gap-3 py-2">
                    <Link href={`/dashboard/players/${p.userId}`} className="truncate hover:underline">
                      {p.name}
                    </Link>
                    <span className="num shrink-0 font-semibold">
                      {p.outcome ? (
                        <>
                          {p.outcome.replace("-", " - ")}
                          {p.point != null && (
                            <span className="ml-2 text-xs text-muted-foreground">{pointsLabel(p.point)}</span>
                          )}
                        </>
                      ) : (
                        <span className="text-xs font-normal text-muted-foreground">
                          {p.locked ? "Locked (hidden)" : p.hasPick ? "Picked (hidden)" : "No pick"}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
        <p className="text-xs text-muted-foreground">
          Before kickoff you only see locked picks in free pools, after locking yours.
        </p>
      </div>
    </Section>
  );
}

function Meetings({ data }: { data: MatchDetails }) {
  const meetings = data.meetings;
  if (!meetings?.length) return null;
  return (
    <Section title="Past meetings">
      <ul className="divide-y divide-border text-sm">
        {meetings.slice(0, 6).map((m) => (
          <li key={m.date} className="grid gap-2 py-2.5">
            <span className="text-[11px] text-muted-foreground">
              {new Date(m.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} ·{" "}
              {m.competition}
            </span>
            <span className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-3">
              <span className="truncate">{m.home}</span>
              <span className="num font-bold">
                {m.homeGoals} - {m.awayGoals}
              </span>
              <span className="truncate text-right">{m.away}</span>
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Table({ data }: { data: MatchDetails }) {
  if (!data.table) return null;
  const playing = [data.homeTeamId, data.awayTeamId];
  return (
    <Section title={`${data.match.competitionName} table`}>
      <div className="overflow-x-auto">
        <table className="num w-full text-xs">
          <thead className="text-muted-foreground">
            <tr className="text-right">
              <th className="py-1 text-left">#</th>
              <th className="py-1 text-left">Team</th>
              {["P", "W", "D", "L", "GD", "Pts"].map((h) => (
                <th key={h} className="px-1 py-1">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.table.map((r) => (
              <tr
                key={r.teamId}
                className={cn("border-t border-border text-right", playing.includes(r.teamId) && "bg-primary/10 font-bold")}
              >
                <td className="py-1.5 pr-2 text-left">{r.position}</td>
                <td className="max-w-32 truncate py-1.5 text-left">{r.team}</td>
                <td className="px-1">{r.played}</td>
                <td className="px-1">{r.won}</td>
                <td className="px-1">{r.draw}</td>
                <td className="px-1">{r.lost}</td>
                <td className="px-1">{r.goalDifference}</td>
                <td className="px-1 font-bold">{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function Result({ data }: { data: MatchDetails }) {
  const { homeTeam, awayTeam } = data.match;
  const pick = data.pick;
  return (
    <Card className="gap-0 p-5 text-center shadow-[var(--shadow-card)]">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        {[homeTeam, awayTeam].map((team, i) => (
          <div key={team.name} className={cn("flex min-w-0 flex-col items-center gap-1.5", i === 0 ? "order-1" : "order-3")}>
            <TeamCrest short={shortCode(team.shortName || team.name)} crest={team.crest} />
            <span className="line-clamp-2 text-sm leading-tight font-semibold">{team.name}</span>
          </div>
        ))}
        <span className="num order-2 text-2xl font-bold">
          {homeTeam.score != null ? `${homeTeam.score} - ${awayTeam.score}` : "v"}
        </span>
      </div>
      <p className="mt-3 text-sm">
        {pick ? (
          <>
            Your pick: <span className="num font-bold">{pick.outcome.replace("-", " - ")}</span>
            {pick.point != null && (
              <span className="text-muted-foreground">
                {" "}· {pointsLabel(pick.point)}, {pick.point} points
              </span>
            )}
          </>
        ) : (
          <span className="text-muted-foreground">You did not predict this match.</span>
        )}
      </p>
    </Card>
  );
}

export default function MatchPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const [data, setData] = useState<MatchDetails | null>(null);
  const [pools, setPools] = useState<PoolPicks[]>([]);
  const [error, setError] = useState("");

  const card = data && !data.kickedOff ? toCardMatch(data) : null;

  const load = useCallback(async () => {
    const [details, poolPicks] = await Promise.all([
      getMatchDetails(matchId),
      getMatchPoolPicks(matchId).catch(() => ({ pools: [] })),
    ]);
    return { details, pools: poolPicks.pools };
  }, [matchId]);

  // After saving or locking, what the player may see changes.
  const refresh = () => {
    load()
      .then((next) => {
        setData(next.details);
        setPools(next.pools);
      })
      .catch(() => undefined);
  };

  const { setPicks, cardProps, dialogs } = usePickEditor(card ? [card] : [], refresh);

  useEffect(() => {
    let active = true;
    load()
      .then((next) => {
        if (!active) return;
        setData(next.details);
        setPools(next.pools);
        const pick = next.details.pick;
        if (pick?.outcome.includes("-")) {
          const [home, away] = pick.outcome.split("-");
          setPicks({ [matchId]: { home, away, saved: pick.outcome, lockedAt: pick.lockedAt ?? undefined } });
        }
      })
      .catch((e) => active && setError(e instanceof Error ? e.message : "Unable to load this match"));
    return () => {
      active = false;
    };
  }, [load, matchId, setPicks]);

  return (
    <AppShell title="Match" description={data ? `Matchday ${data.match.matchday}` : ""}>
      <div className="mx-auto grid max-w-2xl gap-4">
        <Button asChild variant="ghost" size="sm" className="justify-self-start">
          <Link href="/dashboard/predict">
            <ArrowLeft className="size-4" /> Back to predictions
          </Link>
        </Button>

        {error ? (
          <Card className="p-6 text-center text-sm">{error}</Card>
        ) : !data ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-36 w-full rounded-2xl" />)
        ) : (
          <>
            {card ? (
              <PickCard
                {...cardProps(card)}
                time={new Date(data.match.date).toLocaleString("en-GB", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              />
            ) : (
              <Result data={data} />
            )}
            {/* Phones: the label on one line, the name under it. Wider screens keep one line. */}
            {data.venue && (
              <p className="flex flex-col items-center gap-0.5 text-center text-sm sm:flex-row sm:justify-center sm:gap-1.5">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <MapPin className="size-4 shrink-0 text-primary" />
                  Stadium:
                </span>
                <span className="font-semibold">{data.venue}</span>
              </p>
            )}
            <WhatPlayersThink data={data} />
            <PoolPicksSection pools={pools} />
            <Form data={data} />
            <Meetings data={data} />
            <Table data={data} />
          </>
        )}
      </div>
      {dialogs}
    </AppShell>
  );
}

"use client";

import Link from "next/link";
import { CalendarDays, CircleAlert, Lock, LockOpen } from "lucide-react";
import type { Match } from "../../app/lib/mock-data";
import type { PickState } from "./pick-card";

/** A match and the time it kicks off, as the server sends it. */
export type ListedMatch = Match & { kickoffAt?: string };

const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const clubName = (name: string) => name.replace(/^AFC\s+|\s+(FC|AFC)$/g, "");

function Team({ name, short, crest }: { name: string; short: string; crest?: string }) {
  return (
    <span className="flex min-w-0 flex-col items-center gap-1 text-center">
      {crest ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={crest} alt="" className="size-8 object-contain" />
      ) : (
        <span className="grid size-8 place-items-center rounded-lg bg-muted text-[10px] font-bold">{short}</span>
      )}
      <span className="line-clamp-2 w-full text-xs leading-tight font-semibold">{clubName(name)}</span>
    </span>
  );
}

/** One match as a row: the kickoff time, then the pick or a prompt for one. Tapping it opens the match. */
function MatchRow({ match, pick }: { match: ListedMatch; pick?: PickState }) {
  const Icon = pick?.lockedAt ? Lock : LockOpen;
  return (
    <Link
      href={`/dashboard/match/${match.id}`}
      className="grid grid-cols-[minmax(0,1fr)_5.5rem_minmax(0,1fr)] items-center gap-2 rounded-xl border bg-card px-2 py-2.5 shadow-[var(--shadow-card)] transition-colors hover:bg-accent"
    >
      <Team name={match.home} short={match.homeShort} crest={match.homeCrest} />
      <span className="flex flex-col items-center gap-1 text-center">
        <span className="num text-[11px] text-muted-foreground">
          {match.kickoffAt ? timeOf(match.kickoffAt) : match.kickoff}
        </span>
        {pick?.saved ? (
          <>
            <Icon className="size-5 text-success" aria-label={pick.lockedAt ? "Locked" : "Saved, not locked"} />
            <span className="num text-sm font-bold">{pick.saved.replace("-", " - ")}</span>
          </>
        ) : (
          <>
            <CircleAlert className="size-5 text-destructive" />
            <span className="text-xs font-semibold text-destructive">Pick needed</span>
          </>
        )}
      </span>
      <Team name={match.away} short={match.awayShort} crest={match.awayCrest} />
    </Link>
  );
}

/** Matches, earliest first, under a heading for each day. */
export function MatchList({ matches, picks }: { matches: ListedMatch[]; picks: Record<string, PickState> }) {
  const days = new Map<string, ListedMatch[]>();
  for (const match of matches) {
    const day = match.kickoffAt ? dayOf(match.kickoffAt) : "Date to be confirmed";
    days.set(day, [...(days.get(day) ?? []), match]);
  }
  return (
    <div className="grid gap-4">
      {[...days].map(([day, dayMatches]) => (
        <div key={day} className="grid gap-2">
          <h3 className="flex items-center justify-center gap-2 text-sm font-semibold text-muted-foreground">
            <CalendarDays className="size-4 text-primary" /> {day}
          </h3>
          <div className="grid gap-2 lg:grid-cols-2">
            {dayMatches.map((match) => (
              <MatchRow key={match.id} match={match} pick={picks[match.id]} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

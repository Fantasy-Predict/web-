"use client";

import Link from "next/link";
import { CircleAlert, CloudUpload, Loader2, Lock, LockOpen } from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { TeamCrest } from "./card";
import type { Match } from "../../app/lib/mock-data";

export type PickState = {
  home?: string;
  away?: string;
  /** The score the server has, as "2-1". */
  saved?: string;
  saving?: boolean;
  lockedAt?: string;
};

function formatLockTime(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** One upcoming match: its pick state, the two teams and the two score boxes. */
export function PickCard({
  match,
  time,
  pick,
  onScore,
  onLock,
  onRetry,
  detailsHref,
}: {
  match: Match;
  time: string;
  pick: PickState;
  onScore: (side: "home" | "away") => void;
  onLock: () => void;
  onRetry: () => void;
  detailsHref?: string;
}) {
  const locked = Boolean(pick.lockedAt);
  const complete = Boolean(pick.home && pick.away);
  const saved = complete && pick.saved === `${pick.home}-${pick.away}`;

  return (
    <Card className="gap-0 p-4 shadow-[var(--shadow-card)]">
      <div className="flex items-center justify-between gap-3 text-xs font-semibold text-muted-foreground">
        <span className="truncate uppercase tracking-[0.1em]">{match.competitionName ?? match.competition}</span>
        <span className="num shrink-0">{time}</span>
      </div>

      <div className="mt-3 flex min-h-9 items-center justify-between gap-3 rounded-lg bg-muted/50 px-3 py-1.5 text-sm font-medium">
        {locked ? (
          <span className="flex items-center gap-2">
            <Lock className="size-4" /> Locked {formatLockTime(pick.lockedAt!)}
          </span>
        ) : pick.saving ? (
          <span className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Saving…
          </span>
        ) : saved ? (
          <>
            <span className="flex items-center gap-2 text-success">
              <LockOpen className="size-4" /> Saved
            </span>
            <Button size="sm" className="h-7" onClick={onLock}>
              Lock
            </Button>
          </>
        ) : complete ? (
          <>
            <span className="flex items-center gap-2 text-destructive">
              <CircleAlert className="size-4" /> Not saved
            </span>
            <Button size="sm" variant="outline" className="h-7" onClick={onRetry}>
              <CloudUpload className="size-4" /> Save
            </Button>
          </>
        ) : (
          <span className="flex items-center gap-2 text-destructive">
            <CircleAlert className="size-4" /> Pick needed
          </span>
        )}
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        {(["home", "away"] as const).map((side) => {
          const name = side === "home" ? match.home : match.away;
          return (
            <div
              key={side}
              className={`flex min-w-0 flex-col items-center gap-1.5 self-start text-center ${side === "home" ? "order-1" : "order-3"}`}
            >
              <TeamCrest
                short={side === "home" ? match.homeShort : match.awayShort}
                crest={side === "home" ? match.homeCrest : match.awayCrest}
              />
              <span className="line-clamp-2 w-full text-sm leading-tight font-semibold">{name}</span>
            </div>
          );
        })}
        <div className="order-2 flex items-center gap-2">
          {(["home", "away"] as const).map((side) => (
            <button
              key={side}
              type="button"
              disabled={locked || pick.saving}
              onClick={() => onScore(side)}
              aria-label={`${side === "home" ? match.home : match.away} predicted score`}
              className="num h-12 w-12 rounded-lg border-2 border-input text-xl font-bold enabled:hover:border-primary disabled:bg-muted/50"
            >
              {pick[side] ?? ""}
            </button>
          ))}
        </div>
      </div>

      {detailsHref && (
        <Link href={detailsHref} className="mt-3 block text-center text-xs font-semibold text-primary">
          Match details, form and table
        </Link>
      )}
    </Card>
  );
}

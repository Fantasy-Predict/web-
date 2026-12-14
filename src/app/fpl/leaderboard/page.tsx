"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FplShell } from "@/components/layout/fpl-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getFplLeaderboard, type FplLeaderboard } from "@/app/lib/api/endpoints";

export default function FplLeaderboardPage() {
  const [board, setBoard] = useState<FplLeaderboard | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getFplLeaderboard()
      .then(setBoard)
      .catch(err => toast.error(err instanceof Error ? err.message : "Could not load the leaderboard"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <FplShell title="Leaderboard">
      <div className="mb-4">
        <h2 className="text-lg font-bold">Fantasy XI Leaderboard</h2>
        <p className="text-xs text-muted-foreground">
          Every Fantasy Predict team, ranked by total points
          {board?.gameweek?.live ? ` (includes live ${board.gameweek.name} points)` : ""}.
          {board?.myRank ? ` You are ${board.myRank} of ${board.totalTeams}.` : ""}
        </p>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3, 4].map(i => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : !board || board.entries.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">No teams on the leaderboard yet.</CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {board.entries.map(e => (
            <div
              key={`${e.rank}-${e.teamName}-${e.managerName}`}
              className={
                "flex items-center gap-3 rounded-xl border p-3 " +
                (e.isMe ? "border-gold bg-gold/10" : "border-border bg-card")
              }
            >
              <span className="w-8 text-center text-sm font-bold tabular-nums">{e.rank}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {e.teamName}
                  {e.isMe ? <span className="ml-2 text-xs font-medium text-muted-foreground">(you)</span> : null}
                </p>
                <p className="truncate text-xs text-muted-foreground">{e.managerName}</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold tabular-nums">{e.totalPoints}</p>
                <p className="text-[11px] text-muted-foreground">
                  {board.gameweek?.live ? `GW ${e.gwPoints}` : "pts"}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </FplShell>
  );
}

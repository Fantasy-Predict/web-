"use client";

import { useState } from "react";
import Link from "next/link";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import type { MyRanking } from "../../app/lib/api/endpoints";

/** Your global rank and points, overall or for one competition. */
export function RankFigure({ rankings }: { rankings: MyRanking[] | null | undefined }) {
  const [selected, setSelected] = useState("overall");
  const chosen = rankings?.find((r) => (r.competition || "overall") === selected) ?? rankings?.[0];
  const empty = rankings === undefined ? "…" : "—";

  return (
    <div className="flex min-w-0 flex-col justify-between gap-2 rounded-2xl border bg-card p-3 shadow-[var(--shadow-card)] sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase sm:text-xs">
          Global
        </span>
        {rankings && rankings.length > 1 && (
          <Select value={selected} onValueChange={setSelected}>
            <SelectTrigger aria-label="Competition" className="h-7 max-w-36 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {rankings.map((r) => (
                <SelectItem key={r.competition || "overall"} value={r.competition || "overall"}>
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      <Link href="/dashboard/leaderboard" className="flex items-baseline justify-between gap-2">
        <span className="num font-display text-lg font-bold text-gold sm:text-2xl">
          {chosen ? `#${chosen.rank}` : empty}
        </span>
        <span className="num truncate text-sm font-semibold text-primary">
          {chosen ? `${chosen.points.toLocaleString()} pts` : empty}
        </span>
      </Link>
    </div>
  );
}

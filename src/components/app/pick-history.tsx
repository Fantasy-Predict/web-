"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { getPlayerPicks, type PlayerProfile } from "../../app/lib/api/match-page";
import { pointsLabel } from "../../app/lib/points";

type Pick = PlayerProfile["recent"][number];

/** A player's whole pick history, newest first: ten at a time as you reach the bottom. */
export function PickHistory({ userId }: { userId: string }) {
  const [picks, setPicks] = useState<Pick[]>([]);
  const [state, setState] = useState<"loading" | "more" | "done" | "failed">("loading");
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [marker, setMarker] = useState<HTMLDivElement | null>(null);
  // The page already asked for, so a second scroll event can't skip one.
  const wanted = useRef(1);

  useEffect(() => {
    let active = true;
    getPlayerPicks(userId, page).then(
      (data) => {
        if (!active) return;
        // A match kicking off between two pages shifts the list by one; don't show it twice.
        setPicks((seen) => [...seen, ...data.picks.filter((p) => !seen.some((s) => s.matchId === p.matchId))]);
        setState(data.hasMore ? "more" : "done");
      },
      () => active && setState("failed"),
    );
    return () => {
      active = false;
    };
  }, [userId, page, attempt]);

  useEffect(() => {
    if (!marker || state !== "more") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting || wanted.current > page) return;
        wanted.current = page + 1;
        setState("loading");
        setPage(page + 1);
      },
      { rootMargin: "0px 0px 150px 0px" },
    );
    observer.observe(marker);
    return () => observer.disconnect();
  }, [marker, state, page]);

  return (
    <div className="grid gap-3">
      {(picks.length > 0 || state === "done") && (
        <Card className="gap-0 divide-y divide-border px-4 py-1">
          {picks.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">No past picks yet.</p>}
          {picks.map((m) => (
            <Link key={m.matchId} href={`/dashboard/match/${m.matchId}`} className="grid gap-0.5 py-2.5 text-sm">
              <span className="text-[11px] text-muted-foreground">
                {new Date(m.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
              </span>
              <span className="flex justify-between gap-3">
                <span className="truncate font-medium">
                  {m.home} v {m.away}
                </span>
                <span className="num shrink-0 font-bold">{m.score?.replace("-", " - ") ?? "Not finished"}</span>
              </span>
              <span className="num text-xs text-muted-foreground">
                Picked {m.pick.replace("-", " - ")}
                {m.point != null && ` · ${pointsLabel(m.point)}, ${m.point} points`}
              </span>
            </Link>
          ))}
        </Card>
      )}
      {state === "loading" && <Skeleton className="h-24 w-full rounded-2xl" />}
      {state === "failed" && (
        <Button
          variant="outline"
          onClick={() => {
            setState("loading");
            setAttempt((n) => n + 1);
          }}
        >
          Couldn&apos;t load the picks. Try again
        </Button>
      )}
      {state === "more" && <div ref={setMarker} className="h-1" />}
    </div>
  );
}

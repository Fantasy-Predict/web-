"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Card } from "../../../../components/ui/card";
import { Button } from "../../../../components/ui/button";
import { Skeleton } from "../../../../components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../../../components/ui/tabs";
import { getPlayerProfile, type PlayerProfile } from "../../../lib/api/match-page";
import { pointsLabel } from "../../../lib/points";

function Row({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
      <span className="min-w-0 truncate text-muted-foreground">{label}</span>
      <span className="num shrink-0 font-semibold">{value}</span>
    </div>
  );
}

const rankText = (r: { rank: number; total: number }) => `#${r.rank} of ${r.total}`;

export default function PlayerPage() {
  const { userId } = useParams<{ userId: string }>();
  const router = useRouter();
  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getPlayerProfile(userId)
      .then((p) => active && setPlayer(p))
      .catch((e) => active && setError(e instanceof Error ? e.message : "Unable to load this player"));
    return () => {
      active = false;
    };
  }, [userId]);

  const stats = player?.stats;

  return (
    <AppShell title={player?.name ?? "Player"} description="Predictions and rankings">
      <div className="mx-auto grid max-w-2xl gap-4">
        <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => router.back()}>
          <ArrowLeft className="size-4" /> Back
        </Button>

        {error ? (
          <Card className="p-6 text-center text-sm">{error}</Card>
        ) : !player || !stats ? (
          Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-40 w-full rounded-2xl" />)
        ) : (
          <>
            <Card className="grid grid-cols-5 gap-1 p-4 text-center shadow-[var(--shadow-card)]">
              {(
                [
                  ["Played", stats.played],
                  ["Right", stats.result],
                  ["Close", stats.close],
                  ["Exact", stats.exact],
                  ["Points", stats.points],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <p className="num text-xl font-bold">{value}</p>
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase">{label}</p>
                </div>
              ))}
            </Card>

            <Tabs defaultValue="picks">
              <TabsList className="w-full">
                <TabsTrigger value="picks">Picks</TabsTrigger>
                <TabsTrigger value="ranks">Ranks</TabsTrigger>
                <TabsTrigger value="info">Info</TabsTrigger>
              </TabsList>

              <TabsContent value="picks">
                <Card className="gap-0 divide-y divide-border px-4 py-1">
                  {player.recent.length === 0 && (
                    <p className="py-4 text-center text-sm text-muted-foreground">No past picks yet.</p>
                  )}
                  {player.recent.map((m) => (
                    <Link key={m.matchId} href={`/dashboard/match/${m.matchId}`} className="grid gap-0.5 py-2.5 text-sm">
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
              </TabsContent>

              <TabsContent value="ranks">
                <Card className="gap-0 divide-y divide-border px-4 py-1">
                  {player.ranks.global && <Row label="Global" value={rankText(player.ranks.global)} />}
                  {player.ranks.nigeria && <Row label="Nigeria" value={rankText(player.ranks.nigeria)} />}
                  {player.ranks.club && <Row label={`${player.ranks.club.club} fans`} value={rankText(player.ranks.club)} />}
                  {player.ranks.pools.map((p) => (
                    <Row key={p.poolId} label={p.name} value={p.scored === false ? "No points yet" : rankText(p)} />
                  ))}
                </Card>
              </TabsContent>

              <TabsContent value="info">
                <Card className="gap-0 divide-y divide-border px-4 py-1">
                  <Row label="Name" value={player.name} />
                  {player.supports && <Row label="Supports" value={player.supports} />}
                  {player.memberSince && (
                    <Row
                      label="Member since"
                      value={new Date(player.memberSince).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
                    />
                  )}
                  {player.country && <Row label="Country" value={player.country} />}
                </Card>
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </AppShell>
  );
}

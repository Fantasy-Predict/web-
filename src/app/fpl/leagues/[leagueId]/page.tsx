"use client";

import { useEffect, useState } from "react";
import { use } from "react";
import { useRouter } from "next/navigation";
import { Copy, Share2, Swords, TrendingDown, TrendingUp, Trophy, UserMinus } from "lucide-react";
import { toast } from "sonner";
import {
  getFplLeagueStandings,
  getFplH2HResults,
  getFplCurrentGameweek,
  sendFplChallenge,
  leaveFplLeague,
  removeFplLeagueMember,
  closeFplLeague,
  getMyProfile,
  type FplLeague,
  type FplLeagueMember,
  type FplH2HResult,
  type FplGameweek,
} from "@/app/lib/api/endpoints";
import { FplShell } from "@/components/layout/fpl-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/app/lib/utils";

function RankDelta({ current, previous }: { current: number; previous: number | null }) {
  if (previous === null || previous === current) return <span className="text-xs text-muted-foreground">—</span>;
  const delta = previous - current; // positive = moved up
  return (
    <span className={cn("flex items-center gap-0.5 text-xs font-medium", delta > 0 ? "text-success" : "text-destructive")}>
      {delta > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {Math.abs(delta)}
    </span>
  );
}

function ClassicStandings({
  members,
  currentGwId,
  myUserId,
  canRemove,
  onRemove,
}: {
  members: FplLeagueMember[];
  currentGwId: number | null;
  myUserId: string | null;
  canRemove: boolean;
  onRemove: (member: FplLeagueMember) => void;
}) {
  const [challenging, setChallenging] = useState<string | null>(null);
  const [challengeTarget, setChallengeTarget] = useState<FplLeagueMember | null>(null);
  const [gwCount, setGwCount] = useState(1);
  const [wager, setWager] = useState("");

  async function sendChallenge() {
    if (!challengeTarget?.userId || !currentGwId) return;
    const wagerNum = wager.trim() === "" ? 0 : Number(wager);
    if (!Number.isFinite(wagerNum) || wagerNum < 0) {
      toast.error("Enter a valid wager, or leave it empty for a free challenge");
      return;
    }
    setChallenging(challengeTarget._id);
    try {
      await sendFplChallenge({ opponentId: challengeTarget.userId, startGwId: currentGwId, gwCount, wager: wagerNum });
      const label = gwCount === 1 ? `GW${currentGwId}` : `GW${currentGwId}–GW${Math.min(currentGwId + gwCount - 1, 38)}`;
      toast.success(
        wagerNum > 0
          ? `Challenge sent to ${challengeTarget.teamName} for ${label}. Your ₦${wagerNum.toLocaleString("en-NG")} wager is held until they answer.`
          : `Challenge sent to ${challengeTarget.teamName} for ${label}!`,
      );
      setChallengeTarget(null);
      setGwCount(1);
      setWager("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send challenge");
    } finally {
      setChallenging(null);
    }
  }

  return (
    <>
    <Card>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-3 w-10">#</th>
              <th className="px-4 py-3">Team</th>
              <th className="px-4 py-3 text-right">GW</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right hidden sm:table-cell">Move</th>
              <th className="px-4 py-3 w-10" />
            </tr>
          </thead>
          <tbody>
            {members.map((m, i) => (
              <tr key={m._id} className={cn(
                "border-b border-border last:border-0 transition-colors hover:bg-accent/50",
                i === 0 && "bg-yellow-500/5",
              )}>
                <td className="px-4 py-3">
                  <span className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold",
                    i === 0 ? "bg-yellow-500/20 text-yellow-700 dark:text-yellow-400" :
                    i === 1 ? "bg-slate-400/20 text-slate-600 dark:text-slate-300" :
                    i === 2 ? "bg-amber-700/20 text-amber-700 dark:text-amber-400" :
                    "text-muted-foreground",
                  )}>
                    {i + 1}
                  </span>
                </td>
                <td className="px-4 py-3 font-medium truncate max-w-[140px]">{m.teamName}</td>
                <td className="px-4 py-3 text-right font-semibold">{m.gwPoints}</td>
                <td className="px-4 py-3 text-right font-bold">{m.totalPoints}</td>
                <td className="px-4 py-3 text-right hidden sm:table-cell">
                  <RankDelta current={m.currentRank} previous={m.previousRank} />
                </td>
                <td className="px-4 py-3">
                  {m.userId && m.userId !== myUserId && currentGwId && (
                    <button
                      type="button"
                      disabled={challenging === m._id}
                      onClick={() => { setChallengeTarget(m); setGwCount(1); setWager(""); }}
                      title={`Challenge ${m.teamName}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-border hover:bg-accent disabled:opacity-50"
                    >
                      <Swords className="h-3.5 w-3.5 text-muted-foreground" />
                    </button>
                  )}
                  {canRemove && m.userId && m.userId !== myUserId && (
                    <button
                      type="button"
                      onClick={() => onRemove(m)}
                      title={`Remove ${m.teamName}`}
                      className="mt-1 flex h-7 w-7 items-center justify-center rounded-lg border border-border hover:bg-destructive/10"
                    >
                      <UserMinus className="h-3.5 w-3.5 text-destructive" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>

    {/* Challenge duration picker modal */}
    {challengeTarget && currentGwId && (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4" onClick={() => setChallengeTarget(null)}>
        <div className="w-full max-w-sm rounded-2xl bg-background border border-border p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
          <h3 className="font-bold text-base mb-1">Challenge {challengeTarget.teamName}</h3>
          <p className="text-xs text-muted-foreground mb-4">How many consecutive gameweeks should this duel last?</p>
          <div className="grid grid-cols-2 gap-2 mb-5">
            {[1, 3, 5, 38 - currentGwId + 1].filter((v, i, a) => a.indexOf(v) === i && v > 0).map(n => (
              <button
                key={n}
                type="button"
                onClick={() => setGwCount(n)}
                className={`rounded-xl border py-3 text-sm font-semibold transition-all ${gwCount === n ? "border-gold bg-gold/10 text-gold" : "border-border bg-card hover:bg-accent"}`}
              >
                {n === 1 ? "Single GW" : n === 38 - currentGwId + 1 ? "Rest of season" : `${n} GWs`}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mb-4">
            GW{currentGwId} → GW{Math.min(currentGwId + gwCount - 1, 38)} · {gwCount === 1 ? "1 gameweek" : `${gwCount} gameweeks`}
            {" "}(if that gameweek has already begun, it starts at the next one)
          </p>

          <label className="mb-1 block text-xs font-semibold" htmlFor="fpl-wager">Wager (₦, optional)</label>
          <input
            id="fpl-wager"
            inputMode="numeric"
            value={wager}
            onChange={e => setWager(e.target.value.replace(/\D/g, ""))}
            placeholder="0 = a free challenge"
            className="mb-2 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <div className="mb-3 flex flex-wrap gap-1.5">
            {[500, 1000, 5000, 10000].map(v => (
              <button
                key={v}
                type="button"
                onClick={() => setWager(String(v))}
                className="rounded-lg border border-border px-2.5 py-1 text-xs hover:bg-accent"
              >
                ₦{v.toLocaleString("en-NG")}
              </button>
            ))}
          </div>
          {Number(wager) > 0 ? (
            <p className="mb-4 rounded-lg bg-muted/40 p-2.5 text-[11px] text-muted-foreground">
              ₦{Number(wager).toLocaleString("en-NG")} is taken from your wallet now and refunded if they decline or don&apos;t answer within 48 hours.
              If they accept, they put up the same amount. The higher total points wins 90% of the pot (₦{Math.floor(Number(wager) * 2 * 0.9).toLocaleString("en-NG")}); a draw refunds you both.
            </p>
          ) : (
            <p className="mb-4 text-[11px] text-muted-foreground">No wager: a free challenge for bragging rights.</p>
          )}
          <button
            type="button"
            disabled={!!challenging}
            onClick={sendChallenge}
            className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
          >
            {challenging ? "Sending…" : Number(wager) > 0 ? `Send challenge · hold ₦${Number(wager).toLocaleString("en-NG")}` : "Send Challenge"}
          </button>
        </div>
      </div>
    )}
    </>
  );
}

function H2HStandings({ members, results, gwId }: { members: FplLeagueMember[]; results: FplH2HResult[]; gwId: number | null }) {
  return (
    <div className="space-y-5">
      {/* Points table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3 w-10">#</th>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3 text-right">H2H Pts</th>
                <th className="px-4 py-3 text-right">GW Pts</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {members
                .slice()
                .sort((a, b) => (b.h2hPoints ?? 0) - (a.h2hPoints ?? 0))
                .map((m, i) => (
                  <tr key={m._id} className={cn("border-b border-border last:border-0 hover:bg-accent/50", i === 0 && "bg-yellow-500/5")}>
                    <td className="px-4 py-3">
                      <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold",
                        i === 0 ? "bg-yellow-500/20 text-yellow-700 dark:text-yellow-400" : "text-muted-foreground")}>
                        {i + 1}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium truncate max-w-[140px]">{m.teamName}</td>
                    <td className="px-4 py-3 text-right font-bold">{m.h2hPoints ?? 0}</td>
                    <td className="px-4 py-3 text-right">{m.gwPoints}</td>
                    <td className="px-4 py-3 text-right text-muted-foreground">{m.totalPoints}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* GW matchups */}
      {results.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {gwId ? `GW${gwId} Matchups` : "Recent Matchups"}
          </h3>
          <div className="space-y-2">
            {results.map(r => {
              const p1Wins = r.points1 > r.points2;
              const p2Wins = r.points2 > r.points1;
              const draw = r.points1 === r.points2;
              return (
                <div key={r._id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                  <div className={cn("flex-1 text-right", p1Wins && "font-bold text-success")}>
                    <p className="truncate text-sm">{r.teamName1}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className={cn("text-sm font-bold tabular-nums", p1Wins && "text-success")}>{r.points1}</span>
                    <span className="text-xs text-muted-foreground">{draw ? "D" : "–"}</span>
                    <span className={cn("text-sm font-bold tabular-nums", p2Wins && "text-success")}>{r.points2}</span>
                  </div>
                  <div className={cn("flex-1", p2Wins && "font-bold text-success")}>
                    <p className="truncate text-sm">{r.teamName2}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

const naira = (value: number) => `₦${value.toLocaleString("en-NG")}`;

export default function FplLeagueDetailPage({ params }: { params: Promise<{ leagueId: string }> }) {
  const { leagueId } = use(params);
  const router = useRouter();
  const [confirm, setConfirm] = useState<"leave" | "close" | null>(null);
  const [removeTarget, setRemoveTarget] = useState<FplLeagueMember | null>(null);
  const [busy, setBusy] = useState(false);
  const [league, setLeague] = useState<FplLeague | null>(null);
  const [members, setMembers] = useState<FplLeagueMember[]>([]);
  const [h2hResults, setH2hResults] = useState<FplH2HResult[]>([]);
  const [currentGw, setCurrentGw] = useState<FplGameweek | null>(null);
  const [loading, setLoading] = useState(true);
  const [myUserId, setMyUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!leagueId) return;
    let active = true;

    Promise.all([
      getFplLeagueStandings(leagueId),
      getFplCurrentGameweek(),
      getMyProfile(),
    ]).then(async ([standings, gw, profile]) => {
      if (!active) return;
      setLeague(standings.league);
      setMembers(standings.members);
      setCurrentGw(gw);
      setMyUserId(profile?._id ?? null);

      if (standings.league?.type === "h2h" && gw) {
        const results = await getFplH2HResults(leagueId, gw.fplId).catch(() => []);
        if (active) setH2hResults(results);
      }
      if (active) setLoading(false);
    }).catch(err => {
      if (!active) return;
      toast.error(err instanceof Error ? err.message : "Failed to load league");
      setLoading(false);
    });

    return () => { active = false; };
  }, [leagueId]);

  async function handleLeave() {
    if (!league) return;
    setBusy(true);
    try {
      const result = await leaveFplLeague(league._id);
      toast.success(result.refunded > 0 ? `You left the league. Your ${naira(result.refunded)} entry fee was refunded.` : "You left the league.");
      router.push("/fpl/leagues");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not leave the league");
      setBusy(false);
      setConfirm(null);
    }
  }

  async function handleClose() {
    if (!league) return;
    setBusy(true);
    try {
      const result = await closeFplLeague(league._id);
      toast.success(
        result.refundTotal > 0
          ? `League closed. ${naira(result.refundTotal)} was refunded to ${result.refundedMembers} member${result.refundedMembers === 1 ? "" : "s"}.`
          : "League closed.",
      );
      router.push("/fpl/leagues");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not close the league");
      setBusy(false);
      setConfirm(null);
    }
  }

  async function handleRemove() {
    if (!league || !removeTarget) return;
    setBusy(true);
    try {
      const result = await removeFplLeagueMember(league._id, removeTarget._id);
      toast.success(result.refunded > 0 ? `${removeTarget.teamName} was removed and refunded ${naira(result.refunded)}.` : `${removeTarget.teamName} was removed.`);
      setMembers(prev => prev.filter(m => m._id !== removeTarget._id));
      setLeague(prev => (prev ? { ...prev, memberCount: Math.max(0, prev.memberCount - 1) } : prev));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove that member");
    } finally {
      setBusy(false);
      setRemoveTarget(null);
    }
  }

  if (loading) {
    return (
      <FplShell title="League">
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </FplShell>
    );
  }

  if (!league) {
    return (
      <FplShell title="League">
        <Card className="border-dashed">
          <CardContent className="py-16 text-center text-sm text-muted-foreground">
            League not found or you are not a member.
          </CardContent>
        </Card>
      </FplShell>
    );
  }

  return (
    <FplShell
      title={league.name}
      description={`${league.type === "classic" ? "Classic" : "Head-to-Head"} · ${league.memberCount} members`}
    >
      {/* League info card */}
      <Card className="mb-5">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            <div className={cn(
              "flex h-10 w-10 items-center justify-center rounded-xl text-xs font-bold",
              league.type === "h2h" ? "bg-primary/15 text-primary" : "bg-gold/20 text-gold",
            )}>
              {league.type === "h2h" ? "H2H" : "CL"}
            </div>
            <div>
              <p className="font-semibold">{league.name}</p>
              <p className="text-xs text-muted-foreground">Code: <span className="font-mono font-semibold">{league.code}</span></p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { navigator.clipboard.writeText(league.code); toast.success("Invite code copied"); }}
              className="flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-medium hover:bg-accent"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy code
            </button>
            <button
              type="button"
              onClick={() => {
                const url = `${window.location.origin}/fpl/leagues/join`;
                if (navigator.share) {
                  navigator.share({ title: league.name, text: `Join my Fantasy XI league with code ${league.code}`, url });
                } else {
                  navigator.clipboard.writeText(`Join my Fantasy XI league! Code: ${league.code}\n${url}`);
                  toast.success("Share link copied");
                }
              }}
              className="flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-medium hover:bg-accent"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Leave / close the league */}
      {(() => {
        const isCreator = !!myUserId && myUserId === league.adminId;
        const paid = !league.isFree && league.entryFee > 0;
        const started = !!league.started;
        const leaveNote = !paid
          ? "You will leave this league."
          : started
            ? `This league has started, so your ${naira(league.entryFee)} entry fee will NOT be refunded.`
            : `This league has not started, so your ${naira(league.entryFee)} entry fee will be refunded.`;
        return (
          <Card className="mb-5">
            <CardContent className="py-4 text-sm">
              {isCreator ? (
                paid && started ? (
                  <p className="text-xs text-muted-foreground">
                    This paid league has started and its prize pool is in play, so it can&apos;t be closed or have members removed.
                  </p>
                ) : confirm === "close" ? (
                  <div className="space-y-3">
                    <p className="text-xs text-muted-foreground">
                      Close this league for everyone?{paid ? ` Every member who paid gets their ${naira(league.entryFee)} back.` : ""} This can&apos;t be undone.
                    </p>
                    <div className="flex gap-2">
                      <button type="button" disabled={busy} onClick={handleClose} className="rounded-xl bg-destructive px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
                        {busy ? "Closing…" : paid ? "Yes, close and refund" : "Yes, close league"}
                      </button>
                      <button type="button" disabled={busy} onClick={() => setConfirm(null)} className="rounded-xl border border-border px-4 py-2 text-xs font-medium">
                        Keep league
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-muted-foreground">You created this league. You can remove members with the red icon in the table.</p>
                    <button type="button" onClick={() => setConfirm("close")} className="rounded-xl border border-destructive px-4 py-2 text-xs font-semibold text-destructive hover:bg-destructive/10">
                      Close league
                    </button>
                  </div>
                )
              ) : confirm === "leave" ? (
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground">{leaveNote}</p>
                  <div className="flex gap-2">
                    <button type="button" disabled={busy} onClick={handleLeave} className="rounded-xl bg-destructive px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
                      {busy ? "Leaving…" : "Yes, leave league"}
                    </button>
                    <button type="button" disabled={busy} onClick={() => setConfirm(null)} className="rounded-xl border border-border px-4 py-2 text-xs font-medium">
                      Stay
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">{paid ? (started ? "This league has started, so leaving it won't refund your entry fee." : "You can leave before the league starts and get your entry fee back.") : "You can leave this league at any time."}</p>
                  <button type="button" onClick={() => setConfirm("leave")} className="rounded-xl border border-destructive px-4 py-2 text-xs font-semibold text-destructive hover:bg-destructive/10">
                    Leave league
                  </button>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })()}

      {/* Remove-member confirmation */}
      {removeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => !busy && setRemoveTarget(null)}>
          <div className="w-full max-w-sm rounded-2xl border border-border bg-background p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="mb-1 text-base font-bold">Remove {removeTarget.teamName}?</h3>
            <p className="mb-4 text-xs text-muted-foreground">
              {!league.isFree && league.entryFee > 0
                ? `They will get their ${naira(league.entryFee)} entry fee back and be told they were removed.`
                : "They will be removed from the league and told."}
            </p>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={handleRemove} className="flex-1 rounded-xl bg-destructive px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                {busy ? "Removing…" : "Remove"}
              </button>
              <button type="button" disabled={busy} onClick={() => setRemoveTarget(null)} className="flex-1 rounded-xl border border-border px-4 py-2.5 text-sm font-medium">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Standings */}
      {members.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center text-sm text-muted-foreground">
            <Trophy className="h-8 w-8" />
            <p>No standings yet — the first gameweek will populate the table.</p>
          </CardContent>
        </Card>
      ) : league.type === "classic" ? (
        <ClassicStandings
          members={members}
          currentGwId={currentGw?.fplId ?? null}
          myUserId={myUserId}
          canRemove={!!myUserId && myUserId === league.adminId && (league.isFree || !league.started)}
          onRemove={setRemoveTarget}
        />
      ) : (
        <H2HStandings members={members} results={h2hResults} gwId={currentGw?.fplId ?? null} />
      )}
    </FplShell>
  );
}

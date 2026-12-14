"use client";

import { useEffect, useState } from "react";
import { Swords, CheckCircle, XCircle, Clock, Trophy, Timer } from "lucide-react";
import { toast } from "sonner";
import {
  getMyFplChallenges,
  respondToFplChallenge,
  cancelFplChallenge,
  getFplCurrentGameweek,
  getMyProfile,
  type FplChallenge,
  type FplGameweek,
} from "@/app/lib/api/endpoints";
import { FplShell } from "@/components/layout/fpl-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/app/lib/utils";

const STATUS_CONFIG = {
  pending: { label: "Pending", icon: Clock, color: "text-warning" },
  accepted: { label: "Active", icon: CheckCircle, color: "text-success" },
  declined: { label: "Declined", icon: XCircle, color: "text-destructive" },
  resolved: { label: "Finished", icon: Trophy, color: "text-gold" },
  expired: { label: "Expired", icon: Timer, color: "text-muted-foreground" },
  cancelled: { label: "Cancelled", icon: XCircle, color: "text-muted-foreground" },
} as const;

const naira = (value: number) => `₦${value.toLocaleString("en-NG")}`;

function ChallengeCard({
  challenge,
  myUserId,
  onRespond,
  onCancel,
}: {
  challenge: FplChallenge;
  myUserId: string | null;
  onRespond: (id: string, action: "accepted" | "declined") => Promise<void>;
  onCancel: (id: string) => Promise<void>;
}) {
  const isChallenger = challenge.challengerId === myUserId;
  const cfg = STATUS_CONFIG[challenge.status];
  const StatusIcon = cfg.icon;
  const [responding, setResponding] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const wager = challenge.wager ?? 0;

  const myTeamName = isChallenger ? challenge.challengerTeamName : (challenge.opponentTeamName ?? "—");
  const theirTeamName = isChallenger ? (challenge.opponentTeamName ?? "Awaiting acceptance") : challenge.challengerTeamName;
  const myTotal = isChallenger ? challenge.challengerPoints : challenge.opponentPoints;
  const theirTotal = isChallenger ? challenge.opponentPoints : challenge.challengerPoints;
  const showScores = challenge.status === "accepted" || challenge.status === "resolved";
  const rows = challenge.rows ?? [];

  async function handleRespond(action: "accepted" | "declined") {
    setResponding(true);
    try {
      await onRespond(challenge._id, action);
    } finally {
      setResponding(false);
    }
  }

  const leading =
    myTotal == null || theirTotal == null
      ? null
      : myTotal === theirTotal
        ? "Level"
        : myTotal > theirTotal
          ? "You're ahead"
          : `${theirTeamName} lead`;

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn("flex items-center gap-1 text-xs font-semibold", cfg.color)}>
            <StatusIcon className="h-3.5 w-3.5" />
            {cfg.label}
          </span>
          <span className="text-xs text-muted-foreground">
            · GW{challenge.startGwId}{challenge.endGwId !== challenge.startGwId ? `–GW${challenge.endGwId}` : ""}
          </span>
          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", wager > 0 ? "bg-gold/15 text-gold" : "bg-muted text-muted-foreground")}>
            {wager > 0 ? `${naira(wager)} wager` : "Free"}
          </span>
        </div>
        <span className="text-xs text-muted-foreground">
          {new Date(challenge.createdAt).toLocaleDateString()}
        </span>
      </div>

      {/* Duel display */}
      <div className="flex items-center gap-3 mb-3">
        <div className="flex-1 text-right">
          <p className="text-sm font-semibold truncate">{myTeamName}</p>
          {showScores && <p className="text-lg font-bold">{myTotal ?? "—"}</p>}
        </div>
        <div className="flex items-center justify-center">
          <Swords className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold truncate">{theirTeamName}</p>
          {showScores && <p className="text-lg font-bold">{theirTotal ?? "—"}</p>}
        </div>
      </div>

      {/* Head-to-head table: one row per gameweek */}
      {showScores && rows.length > 0 && (
        <div className="mb-3 overflow-hidden rounded-lg border border-border">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-muted/40 text-left text-muted-foreground">
                <th className="px-3 py-2 font-medium">Gameweek</th>
                <th className="px-3 py-2 text-right font-medium">{myTeamName}</th>
                <th className="px-3 py-2 text-right font-medium">{theirTeamName}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const mine = isChallenger ? r.challenger : r.opponent;
                const theirs = isChallenger ? r.opponent : r.challenger;
                return (
                  <tr key={r.gwId} className="border-t border-border">
                    <td className="px-3 py-2">
                      GW{r.gwId}
                      {r.state === "live" && <span className="ml-1.5 rounded bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">live</span>}
                    </td>
                    <td className={cn("num px-3 py-2 text-right font-semibold", mine != null && theirs != null && mine > theirs && "text-success")}>{mine ?? "—"}</td>
                    <td className={cn("num px-3 py-2 text-right font-semibold", mine != null && theirs != null && theirs > mine && "text-success")}>{theirs ?? "—"}</td>
                  </tr>
                );
              })}
              <tr className="border-t border-border bg-muted/30 font-bold">
                <td className="px-3 py-2">Total</td>
                <td className="num px-3 py-2 text-right">{myTotal ?? 0}</td>
                <td className="num px-3 py-2 text-right">{theirTotal ?? 0}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {challenge.status === "accepted" && (
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{leading}</span>
          {wager > 0 && (
            <span>
              Pot {naira(challenge.pot ?? wager * 2)} · winner gets {naira(challenge.payout ?? Math.floor(wager * 2 * 0.9))}
            </span>
          )}
        </div>
      )}

      {/* Waiting for an answer */}
      {isChallenger && challenge.status === "pending" && (
        <p className="text-xs text-muted-foreground">
          {wager > 0 ? `Your ${naira(wager)} wager is held until they answer. ` : ""}
          Unanswered challenges expire after 48 hours{wager > 0 ? " and the wager is refunded" : ""}.
        </p>
      )}
      {isChallenger && challenge.status === "pending" && (
        confirmCancel ? (
          <div className="mt-2 flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="flex-1 border-destructive text-xs text-destructive"
              disabled={responding}
              onClick={async () => {
                setResponding(true);
                await onCancel(challenge._id);
                setResponding(false);
                setConfirmCancel(false);
              }}
            >
              {responding ? "Cancelling…" : wager > 0 ? `Yes, cancel and refund ${naira(wager)}` : "Yes, cancel"}
            </Button>
            <Button size="sm" variant="outline" className="text-xs" disabled={responding} onClick={() => setConfirmCancel(false)}>
              Keep it
            </Button>
          </div>
        ) : (
          <Button size="sm" variant="outline" className="mt-2 w-full text-xs" onClick={() => setConfirmCancel(true)}>
            Cancel challenge
          </Button>
        )
      )}

      {/* Incoming pending challenge — show accept/decline */}
      {!isChallenger && challenge.status === "pending" && (
        <>
          {wager > 0 && (
            <p className="mb-2 text-xs text-muted-foreground">
              Accepting takes {naira(wager)} from your wallet. The higher total wins {naira(challenge.payout ?? Math.floor(wager * 2 * 0.9))}.
            </p>
          )}
          <div className="flex gap-2 mt-2">
            <Button
              size="sm"
              className="flex-1 bg-primary text-white hover:bg-primary/90 text-xs"
              onClick={() => handleRespond("accepted")}
              disabled={responding}
            >
              {responding ? "Working…" : wager > 0 ? `Accept · ${naira(wager)}` : "Accept"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="flex-1 text-xs"
              onClick={() => handleRespond("declined")}
              disabled={responding}
            >
              Decline
            </Button>
          </div>
        </>
      )}

      {/* Result */}
      {challenge.status === "resolved" && challenge.winnerId && (
        <p className={cn(
          "mt-2 text-center text-xs font-semibold",
          challenge.winnerId === myUserId ? "text-success" : "text-destructive"
        )}>
          {challenge.winnerId === myUserId
            ? `You won!${wager > 0 ? ` ${naira(challenge.payout ?? Math.floor(wager * 2 * 0.9))} added to your wallet.` : ""}`
            : "You lost"}
        </p>
      )}
      {challenge.status === "resolved" && !challenge.winnerId && (
        <p className="mt-2 text-center text-xs font-semibold text-muted-foreground">
          Draw{wager > 0 ? " — both wagers refunded" : ""}
        </p>
      )}
      {challenge.status === "expired" && wager > 0 && isChallenger && (
        <p className="mt-2 text-center text-xs text-muted-foreground">No answer in 48 hours — your wager was refunded.</p>
      )}
      {challenge.status === "cancelled" && (
        <p className="mt-2 text-center text-xs text-muted-foreground">
          {isChallenger ? `You cancelled this challenge.${wager > 0 ? " Your wager was refunded." : ""}` : "The sender cancelled this challenge."}
        </p>
      )}
      {challenge.status === "declined" && wager > 0 && isChallenger && (
        <p className="mt-2 text-center text-xs text-muted-foreground">Declined — your wager was refunded.</p>
      )}
    </div>
  );
}

export default function FplChallengesPage() {
  const [challenges, setChallenges] = useState<FplChallenge[]>([]);
  const [currentGw, setCurrentGw] = useState<FplGameweek | null>(null);
  const [loading, setLoading] = useState(true);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [tab, setTab] = useState<"all" | "incoming" | "sent">("all");

  useEffect(() => {
    Promise.all([getMyFplChallenges(), getFplCurrentGameweek(), getMyProfile()]).then(([ch, gw, profile]) => {
      setChallenges(ch);
      setCurrentGw(gw);
      setMyUserId(profile?._id ?? null);
    }).catch(err => {
      toast.error(err instanceof Error ? err.message : "Failed to load challenges");
    }).finally(() => setLoading(false));
  }, []);

  async function handleCancel(id: string) {
    try {
      const result = await cancelFplChallenge(id);
      toast.success(result.refunded > 0 ? `Challenge cancelled. Your ${naira(result.refunded)} wager was refunded.` : "Challenge cancelled");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not cancel the challenge");
    }
    try {
      setChallenges(await getMyFplChallenges());
    } catch {
      /* keep the list we have */
    }
  }

  async function handleRespond(id: string, action: "accepted" | "declined") {
    try {
      await respondToFplChallenge(id, action);
      toast.success(
        action === "accepted"
          ? "Challenge accepted! The head-to-head table is now live."
          : "Challenge declined",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to respond");
    }
    // Reload so the card shows the real status, names and table.
    try {
      setChallenges(await getMyFplChallenges());
    } catch {
      /* keep the list we have */
    }
  }

  const filtered = challenges.filter(c => {
    if (tab === "incoming") return c.opponentId === myUserId;
    if (tab === "sent") return c.challengerId === myUserId;
    return true;
  });

  const incomingPending = challenges.filter(c => c.opponentId === myUserId && c.status === "pending").length;

  return (
    <FplShell title="Challenges">
      {/* Tabs */}
      <div className="mb-5 flex gap-1 rounded-xl border border-border bg-muted/30 p-1">
        {(["all", "incoming", "sent"] as const).map(t => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              "flex-1 rounded-lg px-3 py-2 text-xs font-semibold capitalize transition-colors",
              tab === t ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t === "incoming" && incomingPending > 0
              ? `Incoming (${incomingPending})`
              : t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* How it works info */}
      <div className="mb-5 rounded-xl border border-border bg-card p-4">
        <div className="flex items-start gap-3">
          <Swords className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
          <div className="text-sm">
            <p className="font-semibold">How GW Challenges work</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Challenge any FPL player to a head-to-head duel. Choose 1 GW, several consecutive GWs, or the rest of the season — points accumulate, and the winner is decided when the last GW ends.
              Add a wager if you like: it&apos;s held from you when you send, the other player puts up the same when they accept, and the winner takes 90% of the pot (a draw refunds both).
              To send a challenge, go to any league standings page and tap a member&apos;s name.
              {currentGw ? ` Current gameweek: GW${currentGw.fplId}.` : ""}
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center text-sm text-muted-foreground">
            <Swords className="h-8 w-8" />
            <p>
              {tab === "incoming" ? "No incoming challenges." :
               tab === "sent" ? "You haven't sent any challenges yet." :
               "No challenges yet. Challenge a player from any league standings page."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map(c => (
            <ChallengeCard
              key={c._id}
              challenge={c}
              myUserId={myUserId}
              onRespond={handleRespond}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </FplShell>
  );
}

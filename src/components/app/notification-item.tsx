"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { respondToPoolChallenge, respondToFplChallenge } from "@/app/lib/api/endpoints";
import type { Notification } from "@/app/lib/notifications";
import { Button } from "@/components/ui/button";
import { cn } from "@/app/lib/utils";

const STATUS_LABEL: Record<string, string> = {
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired (no answer in 48 hours)",
  resolved: "Finished",
};

/**
 * One row of the notification bell. A challenge sent to you shows Accept / Decline right
 * here; once answered it shows how it ended, with a link to the head-to-head table.
 */
export function NotificationItem({
  n,
  timeLabel,
  onChanged,
}: {
  n: Notification;
  timeLabel: string;
  onChanged?: () => void;
}) {
  const meta = n.meta;
  const isFpl = meta?.kind === "fpl-challenge" || meta?.kind === "fpl-challenge-update";
  const isRequest =
    (meta?.kind === "pool-challenge" || meta?.kind === "fpl-challenge") && meta?.role === "opponent";
  const [busy, setBusy] = useState<"accepted" | "declined" | null>(null);

  async function respond(action: "accepted" | "declined") {
    if (!meta?.challengeId) return;
    setBusy(action);
    try {
      if (isFpl) await respondToFplChallenge(meta.challengeId, action);
      else await respondToPoolChallenge(meta.challengeId, action);
      toast.success(
        action === "accepted"
          ? isFpl
            ? "Challenge accepted. The head-to-head table is now live on your Challenges page."
            : "Challenge accepted. The head-to-head table is now live in the pool."
          : "Challenge declined",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not answer the challenge");
    } finally {
      setBusy(null);
      onChanged?.(); // reload so the buttons turn into the real status
    }
  }

  const tableHref = isFpl ? "/fpl/challenges" : meta?.poolId ? `/dashboard/pools/${meta.poolId}` : null;
  const showTableLink = !!tableHref && (meta?.status === "accepted" || meta?.status === "resolved");

  return (
    <div className={cn("border-b border-border px-4 py-3 last:border-0", !n.read && "bg-primary/5")}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">{n.title}</p>
        <span className="text-[10px] tabular-nums text-muted-foreground">{timeLabel}</span>
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">{n.body}</p>

      {isRequest && meta?.status === "pending" && (
        <div className="mt-2 flex gap-2">
          <Button
            size="sm"
            className="h-7 gap-1 px-2.5 text-xs"
            disabled={busy !== null}
            onClick={() => respond("accepted")}
          >
            <Check className="h-3.5 w-3.5" />
            {busy === "accepted" ? "Accepting…" : `Accept${meta.wager ? ` · ₦${meta.wager.toLocaleString("en-NG")}` : ""}`}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1 border-red-500/30 px-2.5 text-xs text-red-600 hover:bg-red-500/10"
            disabled={busy !== null}
            onClick={() => respond("declined")}
          >
            <X className="h-3.5 w-3.5" />
            {busy === "declined" ? "Declining…" : "Decline"}
          </Button>
        </div>
      )}

      {isRequest && meta?.status && meta.status !== "pending" && (
        <p className="mt-1.5 text-[11px] font-semibold text-muted-foreground">
          {STATUS_LABEL[meta.status] ?? meta.status}
        </p>
      )}

      {showTableLink && (
        <Link
          href={tableHref ?? "#"}
          className="mt-1.5 inline-block text-[11px] font-medium text-primary underline underline-offset-2"
        >
          View head-to-head table
        </Link>
      )}
    </div>
  );
}

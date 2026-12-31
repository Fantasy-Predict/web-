"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ClipboardList, Lock, Mail } from "lucide-react";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "../ui/dialog";
import { emailPicks } from "../../app/lib/api/match-page";
import type { Match } from "../../app/lib/mock-data";
import type { PickState } from "./pick-card";

/** All your picks for the matchday on one screen, with the option to email them to yourself. */
export function PickSummary({
  matchday,
  competition,
  matches,
  picks,
}: {
  matchday: string;
  competition: string;
  matches: Match[];
  picks: Record<string, PickState>;
}) {
  const [sending, setSending] = useState(false);

  async function send() {
    setSending(true);
    try {
      await emailPicks({ matchday, competition });
      toast.success("Your picks are on the way to your email");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to send the email");
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <ClipboardList className="size-4" /> Pick summary
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Matchday {matchday} picks</DialogTitle>
          <DialogDescription>What you have saved for this matchday.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y divide-border text-sm">
          {matches.map((m) => (
            <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_1rem] items-center gap-2 py-2">
              <span className="truncate">{m.home}</span>
              <span className="num font-bold">{picks[m.id]?.saved?.replace("-", " - ") ?? "No pick"}</span>
              <span className="truncate text-right">{m.away}</span>
              {picks[m.id]?.lockedAt ? <Lock className="size-3.5" aria-label="Locked" /> : <span />}
            </li>
          ))}
        </ul>
        <Button onClick={send} disabled={sending}>
          <Mail className="size-4" /> {sending ? "Sending…" : "Email this to me"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

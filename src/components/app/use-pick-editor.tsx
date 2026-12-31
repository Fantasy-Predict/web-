"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { createPrediction, lockPrediction } from "../../app/lib/api/endpoints";
import type { Match } from "../../app/lib/mock-data";
import type { PickState } from "./pick-card";
import { ScorePad } from "./score-pad";

/**
 * Entering, saving and locking picks, shared by the Predict screen and the match page.
 * Render `dialogs` once and give each PickCard `cardProps(match)`.
 */
export function usePickEditor(matches: Match[], onChange?: () => void) {
  const [picks, setPicks] = useState<Record<string, PickState>>({});
  const [pad, setPad] = useState<{ matchId: string; side: "home" | "away" } | null>(null);
  const [locking, setLocking] = useState<Match | null>(null);

  const update = (matchId: string, next: Partial<PickState>) =>
    setPicks((prev) => ({ ...prev, [matchId]: { ...prev[matchId], ...next } }));

  // Saves for a match run one after another, so an older score can never land last.
  const queue = useRef(new Map<string, Promise<unknown>>());

  // A pick saves itself as soon as both scores are in.
  async function save(match: Match, home: string, away: string) {
    const outcome = `${home}-${away}`;
    update(match.id, { saving: true });
    const request = (queue.current.get(match.id) ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => createPrediction({ match: match.id, competition: match.competition, outcome }));
    queue.current.set(match.id, request);
    const isLatest = () => queue.current.get(match.id) === request;
    try {
      await request;
      update(match.id, isLatest() ? { saving: false, saved: outcome } : { saved: outcome });
      onChange?.();
    } catch (error) {
      if (isLatest()) update(match.id, { saving: false });
      toast.error(error instanceof Error ? error.message : "Unable to save your pick");
    }
  }

  function setScore(match: Match, side: "home" | "away", value: string) {
    const next = { ...picks[match.id], [side]: value || undefined };
    update(match.id, { [side]: value || undefined });
    if (next.home && next.away) save(match, next.home, next.away);
  }

  function enterScore(score: number) {
    if (!pad) return;
    const match = matches.find((m) => m.id === pad.matchId);
    if (!match) return;
    setScore(match, pad.side, String(score));
    // After the home score, move on to the away score if it is still empty.
    setPad(pad.side === "home" && !picks[match.id]?.away ? { matchId: match.id, side: "away" } : null);
  }

  async function confirmLock() {
    const match = locking;
    const outcome = match && picks[match.id]?.saved;
    setLocking(null);
    if (!match || !outcome) return;
    try {
      const { lockedAt } = await lockPrediction({ match: match.id, outcome });
      update(match.id, { lockedAt });
      onChange?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to lock your pick");
    }
  }

  const cardProps = (match: Match) => ({
    match,
    pick: picks[match.id] ?? {},
    onScore: (side: "home" | "away") => setPad({ matchId: match.id, side }),
    onType: (side: "home" | "away", value: string) => setScore(match, side, value),
    onLock: () => setLocking(match),
    onRetry: () => save(match, picks[match.id].home!, picks[match.id].away!),
  });

  const padMatch = pad ? matches.find((m) => m.id === pad.matchId) : undefined;

  const dialogs = (
    <>
      <ScorePad
        team={padMatch ? (pad!.side === "home" ? padMatch.home : padMatch.away) : null}
        onPick={enterScore}
        onClose={() => setPad(null)}
      />
      <AlertDialog open={locking !== null} onOpenChange={(open) => !open && setLocking(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Lock this pick?</AlertDialogTitle>
            <AlertDialogDescription>
              {locking ? `${locking.home} ${picks[locking.id]?.saved?.replace("-", " - ")} ${locking.away}. ` : ""}
              You can&apos;t change it after locking.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmLock}>Lock pick</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );

  return { picks, setPicks, cardProps, dialogs };
}

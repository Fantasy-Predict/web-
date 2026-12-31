"use client";

import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "../ui/sheet";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
const HIGH = [10, 11, 12, 13, 14, 15];

/** Tap-to-enter score pad (0–15) that slides up from the bottom. `team` is null when closed. */
export function ScorePad({
  team,
  onPick,
  onClose,
}: {
  team: string | null;
  onPick: (score: number) => void;
  onClose: () => void;
}) {
  return (
    <Sheet open={team !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-w-md gap-0 rounded-t-2xl p-0 pb-4">
        <SheetHeader className="pb-2">
          <SheetTitle className="text-primary">{team}</SheetTitle>
          <SheetDescription className="sr-only">Choose the number of goals</SheetDescription>
        </SheetHeader>
        <div className="grid grid-cols-3 border-t border-border">
          {DIGITS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onPick(n)}
              className={`num border-b border-border py-3 text-xl font-semibold hover:bg-muted ${n === 0 ? "col-start-2" : ""}`}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-6 gap-2 px-4">
          {HIGH.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onPick(n)}
              className="num rounded-lg border border-border py-2 text-sm font-semibold hover:bg-muted"
            >
              {n}
            </button>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}

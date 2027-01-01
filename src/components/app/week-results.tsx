import Link from "next/link";
import { AccordionContent, AccordionItem, AccordionTrigger } from "../ui/accordion";
import type { Match } from "../../app/lib/mock-data";
import { pointsLabel } from "../../app/lib/points";
import { cn } from "../../app/lib/utils";

const GRID = "grid grid-cols-[minmax(0,1fr)_4.5rem_5.5rem] items-center gap-2";

/** The side the pick backed, as a short tag: the team's letters, or DRW. */
function backed(match: Match, home: number, away: number) {
  return home === away ? "DRW" : home > away ? match.homeShort : match.awayShort;
}

function Row({ match }: { match: Match }) {
  const prediction = match.prediction?.[0];
  const [home, away] = (prediction?.outcome ?? "-").split("-");
  const points = prediction?.point;
  return (
    <Link href={`/dashboard/match/${match.id}`} className={cn(GRID, "border-t border-border py-2 hover:bg-muted/50")}>
      <span className="grid min-w-0 gap-0.5">
        {[
          [match.score?.home, match.home],
          [match.score?.away, match.away],
        ].map(([goals, team], i) => (
          <span key={i} className="flex min-w-0 gap-2">
            <span className="num w-3 shrink-0 font-bold">{goals ?? "-"}</span>
            <span className="truncate">{String(team).replace(/^AFC\s+|\s+(FC|AFC)$/g, "")}</span>
          </span>
        ))}
      </span>
      <span className="grid justify-items-center gap-0.5">
        <span className="rounded bg-muted px-1.5 text-[10px] font-bold">{backed(match, Number(home), Number(away))}</span>
        <span className="num font-bold">
          {home}-{away}
        </span>
      </span>
      {points == null ? (
        <span className="justify-self-end text-xs text-muted-foreground">Pending</span>
      ) : (
        <span
          className={cn(
            "flex items-center justify-self-end gap-1 rounded-full py-0.5 pr-2 pl-0.5 text-[10px] font-bold uppercase text-white",
            points > 0 ? "bg-success" : "bg-destructive",
          )}
        >
          <span className="num grid size-5 place-items-center rounded-full bg-black/25 text-[11px]">{points}</span>
          {pointsLabel(points)}
        </span>
      )}
    </Link>
  );
}

/** One matchday, folded to its name and points until opened. */
export function WeekResults({ matchday, matches }: { matchday: string; matches: Match[] }) {
  const total = matches.reduce((sum, m) => sum + (m.prediction?.[0]?.point ?? 0), 0);
  return (
    <AccordionItem value={matchday} className="rounded-2xl border bg-card px-4 shadow-[var(--shadow-card)] last:border-b">
      <AccordionTrigger className="items-center hover:no-underline">
        <span className="flex flex-1 items-center justify-between gap-3">
          <span className="text-sm font-semibold">{matchday === "unknown" ? "Other matches" : `Matchday ${matchday}`}</span>
          <span className="num font-display text-base font-bold text-primary">{total} pts</span>
        </span>
      </AccordionTrigger>
      <AccordionContent className="text-xs">
        <div className={cn(GRID, "pb-1 font-semibold text-muted-foreground")}>
          <span>Match</span>
          <span className="text-center">Your pick</span>
          <span />
        </div>
        {matches.map((match) => (
          <Row key={match.id} match={match} />
        ))}
        <div className="flex justify-between border-t border-border pt-2 text-sm font-bold">
          <span>Total</span>
          <span className="num">{total}</span>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

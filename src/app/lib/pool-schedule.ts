import type { Pool } from "./mock-data";

/** Short, plain-words description of how long a pool runs. Season pools (and old pools) return null. */
export function poolScheduleLabel(pool: Pick<Pool, "duration" | "startMatchday" | "endMatchday">): string | null {
  if (!pool.duration || pool.duration === "season" || pool.startMatchday == null) return null;
  if (pool.duration === "weekly") {
    return `Weekly · winner paid every matchday, from matchday ${pool.startMatchday}`;
  }
  const end = pool.endMatchday;
  if (end == null || end === pool.startMatchday) return `Fixed length · matchday ${pool.startMatchday}`;
  return `Fixed length · matchdays ${pool.startMatchday}–${end}`;
}

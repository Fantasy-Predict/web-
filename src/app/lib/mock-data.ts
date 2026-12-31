export type Match = {
  id: string;
  competition: string;
  competitionName?: string;
  matchday?: string;
  home: string;
  away: string;
  homeShort: string;
  awayShort: string;
  homeCrest?: string;
  awayCrest?: string;
  kickoff: string;
  status: "upcoming" | "live" | "finished";
  /** Kicked off but the final score isn't in yet (Fixtures page only). */
  awaitingResult?: boolean;
  score?: { home: number; away: number };
  prediction?: { outcome: string; point?: number; lockedAt?: string }[];
};

export type Pool = {
  id: string;
  name: string;
  competition: string;
  competitionId?: string;
  entryFee: number;
  players: number;
  /** Maximum number of players; 0 means the pool has no limit. */
  maxPlayers: number;
  prizePool: number;
  privacy: "public" | "private";
  progress: number;
  rank?: number;
  type: "free" | "monetized";
  poolFor: "office" | "friends-family" | "open" | "media-blog" | "business" | "other";
  prizeType: "fun" | "prizes";
  introduction?: string;
  platformFeePercentage: number;
  createdBy?: string;
  isCreator?: boolean;
  /** "pending" = paid private pool, waiting for the creator to approve this player. */
  memberStatus?: "pending" | "approved";
  inviteCode?: string;
  prizeDistribution?: { position: number; percentage: number }[];
  settled?: boolean;
  /** Closed by the creator or an admin, or already paid out. */
  closed?: boolean;
  /** How long the pool runs. Missing = season (every pick counts all season). */
  duration?: "season" | "weekly" | "fixed";
  startMatchday?: number | null;
  endMatchday?: number | null;
};

export type LeaderboardRow = {
  id: string;
  username: string;
  country: string;
  total: number;
  weekly: number;
  movement: number;
};

export type Transaction = {
  id: string;
  type: string;
  /** Friendlier name for the row (e.g. "Pool entry"); falls back to type. */
  label?: string;
  amount: number;
  status: string;
  date: string;
};

export function formatNaira(value: number) {
  const sign = value < 0 ? "-" : "";
  return `${sign}₦${Math.abs(value).toLocaleString("en-NG")}`;
}

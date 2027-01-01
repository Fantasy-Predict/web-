// The match page, player profile, pool picks and the picks email.
import { apiFetch } from "./client";

export type FormResult = "W" | "D" | "L";

export type MatchTeam = { name: string; shortName?: string; crest?: string; score: number | null };

export type TableRow = {
  position: number;
  teamId: number;
  team: string;
  crest?: string;
  played: number;
  won: number;
  draw: number;
  lost: number;
  goalDifference: number;
  points: number;
};

export type MatchDetails = {
  match: {
    _id: string;
    competition: string;
    competitionName: string;
    matchday: string;
    date: string;
    status: string;
    homeTeam: MatchTeam;
    awayTeam: MatchTeam;
  };
  kickedOff: boolean;
  pick: { outcome: string; lockedAt: string | null; point: number | null } | null;
  community:
    | { status: "lock-first" | "after-kickoff" | "too-few" }
    | { status: "shown"; total: number; home: number; draw: number; away: number };
  homeTeamId: number | null;
  awayTeamId: number | null;
  venue: string | null;
  meetings:
    | { date: string; competition: string; home: string; away: string; homeGoals: number; awayGoals: number }[]
    | null;
  table: TableRow[] | null;
  homeForm: FormResult[] | null;
  awayForm: FormResult[] | null;
};

export type PoolPicks = {
  poolId: string;
  name: string;
  paid: boolean;
  players: {
    userId: string;
    name: string;
    hasPick: boolean;
    locked: boolean;
    outcome: string | null;
    point: number | null;
  }[];
};

export type PlayerProfile = {
  userId: string;
  name: string;
  country: string | null;
  supports: string | null;
  memberSince: string | null;
  stats: { played: number; result: number; close: number; exact: number; points: number };
  ranks: {
    global: { rank: number; total: number } | null;
    nigeria: { rank: number; total: number } | null;
    club: { club: string; rank: number; total: number } | null;
    pools: { poolId: string; name: string; rank: number; total: number; points?: number; scored?: boolean }[];
  };
  recent: {
    matchId: string;
    date: string;
    home: string;
    away: string;
    score: string | null;
    pick: string;
    point: number | null;
  }[];
};

export const getMatchDetails = (matchId: string) =>
  apiFetch<MatchDetails>(`/v1/matches/${encodeURIComponent(matchId)}/details`);

export const getMatchPoolPicks = (matchId: string) =>
  apiFetch<{ pools: PoolPicks[] }>(`/v1/matches/${encodeURIComponent(matchId)}/pool-picks`);

export const getPlayerProfile = (userId: string) =>
  apiFetch<PlayerProfile>(`/v1/leaderboard/player/${encodeURIComponent(userId)}`);

/** Ten of a player's picks a page, newest match first. */
export const getPlayerPicks = (userId: string, page: number) =>
  apiFetch<{ picks: PlayerProfile["recent"]; hasMore: boolean }>(
    `/v1/leaderboard/player/${encodeURIComponent(userId)}/picks?page=${page}`,
  );

export const emailPicks = (payload: { matchday: string; competition: string }) =>
  apiFetch("/v1/predictions/send-mail", { method: "POST", body: payload });

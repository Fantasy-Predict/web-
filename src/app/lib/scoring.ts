// lib/scoring.ts

export type Prediction = {
  outcome: "home" | "draw" | "away";
  homeScore: number;
  awayScore: number;
};

export type ActualResult = {
  outcome: "home" | "draw" | "away";
  homeScore: number;
  awayScore: number;
};

export type ScoringResult = {
  points: number;
  label: "Exact" | "Close" | "Correct" | "Wrong";
  description: string;
};

/**
 * Calculate points based on prediction vs actual result
 * 
 * Points System:
 * - Exact score: 5 points
 * - Close: 3 points. From 15 Dec 2026 (matches before that used the same goal difference): the right
 *   winner, with ONE team's goals exactly right and the other team's goals exactly one off. Draws are never close.
 * - Correct outcome: 2 points (matches the server, which is what actually awards points)
 * - Wrong: 0 points
 */
// 13:50 Nigerian time (WAT) on 15 Dec 2026 — same moment as the server (CLOSE_RULE_START).
const CLOSE_RULE_STARTS_AT = new Date("2026-12-15T12:50:54.000Z").getTime();

export function calculatePoints(
  prediction: Prediction,
  actual: ActualResult,
  kickoff?: Date | string | null
): ScoringResult {
  // 1. Check Exact Score
  if (
    prediction.homeScore === actual.homeScore &&
    prediction.awayScore === actual.awayScore
  ) {
    return {
      points: 5,
      label: "Exact",
      description: "Perfect prediction! Exact score matched.",
    };
  }

  // 2. Check Close. Same rule as the server.
  const useNewRule = !kickoff || new Date(kickoff).getTime() >= CLOSE_RULE_STARTS_AT;
  const sameWinner =
    (prediction.homeScore > prediction.awayScore && actual.homeScore > actual.awayScore) ||
    (prediction.homeScore < prediction.awayScore && actual.homeScore < actual.awayScore);
  const isClose = useNewRule
    ? sameWinner &&
      Math.abs(prediction.homeScore - actual.homeScore) + Math.abs(prediction.awayScore - actual.awayScore) === 1
    : prediction.homeScore - prediction.awayScore === actual.homeScore - actual.awayScore;

  if (isClose) {
    return {
      points: 3,
      label: "Close",
      description: useNewRule
        ? "Close score: right winner, one team's goals exact and the other one goal off."
        : "Correct goal difference.",
    };
  }

  // 3. Check Outcome (Correct)
  if (prediction.outcome === actual.outcome) {
    return {
      points: 2,
      label: "Correct",
      description: "Correct outcome (win/draw/loss).",
    };
  }

  // 4. Wrong
  return {
    points: 0,
    label: "Wrong",
    description: "Incorrect prediction.",
  };
}

/**
 * Helper to get outcome from score
 */
export function getOutcomeFromScore(
  homeScore: number,
  awayScore: number
): "home" | "draw" | "away" {
  if (homeScore > awayScore) return "home";
  if (homeScore < awayScore) return "away";
  return "draw";
}
/** What a scored prediction is called. */
export function pointsLabel(points: number): "Exact" | "Close" | "Right" | "Wrong" {
  return points >= 5 ? "Exact" : points >= 3 ? "Close" : points >= 1 ? "Right" : "Wrong";
}

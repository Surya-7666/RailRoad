/**
 * TOPSIS (Technique for Order of Preference by Similarity to Ideal Solution)
 * Ranks Pareto-optimal stitched routes across 4 weighted criteria:
 * - totalDurationMinutes (cost criterion, weight: 0.35)
 * - totalFareInr         (cost criterion, weight: 0.25)
 * - seatCertainty        (benefit criterion, weight: 0.25)
 * - netSlackMinutes      (benefit criterion, weight: 0.15)
 */

const DEFAULT_WEIGHTS = {
  duration: 0.35,
  fare: 0.25,
  certainty: 0.25,
  slack: 0.15
};

export function rankWithTopsis(candidates = [], weights = DEFAULT_WEIGHTS) {
  if (candidates.length === 0) return [];
  if (candidates.length === 1) {
    return [{ ...candidates[0], topsisScore: 1 }];
  }

  // Step 1: Compute vector norms (denominators) for each criterion
  const normDuration =
    Math.sqrt(candidates.reduce((sum, c) => sum + c.totalDurationMinutes ** 2, 0)) || 1;
  const normFare =
    Math.sqrt(candidates.reduce((sum, c) => sum + c.totalFareInr ** 2, 0)) || 1;
  const normCertainty =
    Math.sqrt(candidates.reduce((sum, c) => sum + c.seatCertainty ** 2, 0)) || 1;
  const normSlack =
    Math.sqrt(candidates.reduce((sum, c) => sum + Math.max(c.netSlackMinutes, 0) ** 2, 0)) || 1;

  // Step 2: Build weighted normalized decision matrix
  const matrix = candidates.map((c) => ({
    duration: (c.totalDurationMinutes / normDuration) * weights.duration,
    fare: (c.totalFareInr / normFare) * weights.fare,
    certainty: (c.seatCertainty / normCertainty) * weights.certainty,
    slack: (Math.max(c.netSlackMinutes, 0) / normSlack) * weights.slack
  }));

  // Step 3: Determine ideal best (A+) and ideal worst (A-)
  // Duration and Fare are cost criteria (lower is better)
  // Certainty and Slack are benefit criteria (higher is better)
  const idealBest = {
    duration: Math.min(...matrix.map((m) => m.duration)),
    fare: Math.min(...matrix.map((m) => m.fare)),
    certainty: Math.max(...matrix.map((m) => m.certainty)),
    slack: Math.max(...matrix.map((m) => m.slack))
  };

  const idealWorst = {
    duration: Math.max(...matrix.map((m) => m.duration)),
    fare: Math.max(...matrix.map((m) => m.fare)),
    certainty: Math.min(...matrix.map((m) => m.certainty)),
    slack: Math.min(...matrix.map((m) => m.slack))
  };

  // Step 4: Calculate Euclidean separation distances and relative closeness score
  const scored = candidates.map((candidate, idx) => {
    const row = matrix[idx];

    const distBest = Math.sqrt(
      (row.duration - idealBest.duration) ** 2 +
        (row.fare - idealBest.fare) ** 2 +
        (row.certainty - idealBest.certainty) ** 2 +
        (row.slack - idealBest.slack) ** 2
    );

    const distWorst = Math.sqrt(
      (row.duration - idealWorst.duration) ** 2 +
        (row.fare - idealWorst.fare) ** 2 +
        (row.certainty - idealWorst.certainty) ** 2 +
        (row.slack - idealWorst.slack) ** 2
    );

    const denominator = distBest + distWorst;
    const topsisScore = denominator === 0 ? 1 : Number((distWorst / denominator).toFixed(4));

    return {
      ...candidate,
      topsisScore
    };
  });

  // Step 5: Sort descending by TOPSIS closeness score
  return scored.sort((a, b) => b.topsisScore - a.topsisScore);
}
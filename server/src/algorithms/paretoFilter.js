/**
 * Pareto Frontier Filter
 * Eliminates dominated stitched route candidates across 3 objectives:
 * 1. Minimize totalDurationMinutes
 * 2. Minimize totalFareInr
 * 3. Maximize seatCertainty (and netSlackMinutes as tie-breaker)
 */

function dominates(routeA, routeB) {
  const noWorseDuration = routeA.totalDurationMinutes <= routeB.totalDurationMinutes;
  const noWorseFare = routeA.totalFareInr <= routeB.totalFareInr;
  const noWorseCertainty = routeA.seatCertainty >= routeB.seatCertainty;

  const strictlyBetterInAtLeastOne =
    routeA.totalDurationMinutes < routeB.totalDurationMinutes ||
    routeA.totalFareInr < routeB.totalFareInr ||
    routeA.seatCertainty > routeB.seatCertainty;

  return noWorseDuration && noWorseFare && noWorseCertainty && strictlyBetterInAtLeastOne;
}

export function filterParetoOptimal(candidates = []) {
  if (candidates.length <= 1) {
    return [...candidates];
  }

  return candidates.filter((candidate, idx) => {
    for (let i = 0; i < candidates.length; i += 1) {
      if (i === idx) continue;
      if (dominates(candidates[i], candidate)) {
        return false;
      }
    }
    return true;
  });
}
import { BASELINE_START } from "./data";

export interface Plan {
  startHour: number;
  /** Hours of day the machine runs, e.g. [12, 13, 14, 15]. */
  hours: number[];
  /** EUR for the planned run. */
  cost: number;
  /** EUR for the baseline run (same length, starting at the baseline hour). */
  baselineCost: number;
  saving: number;
  /** EUR/MWh, simple mean over the run hours. */
  avgPrice: number;
  baselineAvgPrice: number;
  baselineStartHour: number;
}

function blockPriceSum(prices: readonly number[], start: number, len: number): number {
  let sum = 0;
  for (let h = start; h < start + len; h++) sum += prices[h] ?? 0;
  return sum;
}

/**
 * Cheapest contiguous block of `runHours` within the day. Ties go to the
 * earliest start, except that a tie with the baseline keeps the baseline. Cost = sum(price * loadMw) over the run hours (1 h steps).
 * The run must finish by `deadlineHour` (default: end of day). The baseline starts at
 * BASELINE_START, shifted earlier if it would miss the deadline.
 */
export function planRun(
  prices: readonly number[],
  runHours: number,
  loadMw: number,
  deadlineHour = prices.length,
): Plan {
  if (!Number.isInteger(runHours) || runHours < 1 || runHours > 24) {
    throw new RangeError("Run hours must be a whole number from 1 to 24.");
  }
  if (!Number.isFinite(loadMw) || loadMw < 0) {
    throw new RangeError("Load must be a number of 0 MW or more.");
  }
  if (!Number.isInteger(deadlineHour) || deadlineHour < 1 || deadlineHour > prices.length) {
    throw new RangeError("Finish-by hour must be a whole number from 1 to 24.");
  }
  if (deadlineHour < runHours) {
    throw new RangeError("The run does not fit before the finish-by hour.");
  }

  // Latest start that still finishes by the deadline.
  const lastStart = deadlineHour - runHours;
  let startHour = 0;
  let best = blockPriceSum(prices, 0, runHours);
  for (let s = 1; s <= lastStart; s++) {
    const sum = blockPriceSum(prices, s, runHours);
    if (sum < best) {
      best = sum;
      startHour = s;
    }
  }

  const baselineStartHour = Math.min(BASELINE_START, lastStart);
  const baselineSum = blockPriceSum(prices, baselineStartHour, runHours);
  // No gain from moving: stay on the baseline instead of shifting for nothing.
  if (baselineSum === best) startHour = baselineStartHour;
  const cost = best * loadMw;
  const baselineCost = baselineSum * loadMw;

  return {
    startHour,
    hours: Array.from({ length: runHours }, (_, i) => startHour + i),
    cost,
    baselineCost,
    saving: baselineCost - cost,
    avgPrice: best / runHours,
    baselineAvgPrice: baselineSum / runHours,
    baselineStartHour,
  };
}

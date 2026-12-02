import type { Machine } from "./site";

// Invented day-ahead prices in EUR/MWh, index = hour of day (0 = 00:00-01:00).
// Shape: cheap night, morning peak, midday solar dip, evening peak.
export const PRICES: readonly number[] = [
  72, 66, 62, 60, 64, 78, 104, 139, 151, 132, 104, 82, 61, 52, 49, 57, 86, 128,
  164, 171, 149, 117, 94, 80,
];

// Baseline: both machines start at 08:00 today, which stacks their load.
export const BASELINE_START = 8;

export const DEFAULT_CAP_MW = 4;
export const DEFAULT_MACHINES: readonly Machine[] = [
  { name: "Compressor", loadMw: 2, runHours: 4, minBlock: 2, deadline: 24, baselineStart: BASELINE_START },
  { name: "Press", loadMw: 3, runHours: 3, minBlock: 3, deadline: 24, baselineStart: BASELINE_START },
];

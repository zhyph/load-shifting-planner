// Invented day-ahead prices in EUR/MWh, index = hour of day (0 = 00:00-01:00).
// Shape: cheap night, morning peak, midday solar dip, evening peak.
export const PRICES: readonly number[] = [
  72, 66, 62, 60, 64, 78, 104, 139, 151, 132, 104, 82, 61, 52, 49, 57, 86, 128,
  164, 171, 149, 117, 94, 80,
];

export const DEFAULT_RUN_HOURS = 4;
export const DEFAULT_LOAD_MW = 2;

// Baseline: the machine runs 08:00 to 12:00 (when run hours = 4).
export const BASELINE_START = 8;

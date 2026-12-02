import { blocksOf, type SitePlan } from "./site";

export interface Report {
  passed: string[];
  failed: string[];
}

/**
 * Pre-flight check: re-derive everything a plan claims from the raw prices and
 * list which rules hold. Written independently of the planner's own arithmetic.
 * The page only shows a plan when `failed` is empty.
 */
export function checkSite(prices: readonly number[], plan: SitePlan): Report {
  const report: Report = { passed: [], failed: [] };
  const rule = (label: string, problems: string[]) => {
    if (problems.length === 0) report.passed.push(label);
    else report.failed.push(`${label}: ${problems.join("; ")}`);
  };
  const { machines, hours, capMw } = plan;

  const exact: string[] = [];
  const blocks: string[] = [];
  const late: string[] = [];
  machines.forEach((mc, i) => {
    const row = hours[i] ?? [];
    const n = row.filter(Boolean).length;
    if (n !== mc.runHours) exact.push(`${mc.name} runs ${n} h, needs ${mc.runHours} h`);
    for (const b of blocksOf(row)) {
      if (b.end - b.start < mc.minBlock) blocks.push(`${mc.name} has a ${b.end - b.start} h block, min is ${mc.minBlock} h`);
      if (b.end > mc.deadline) late.push(`${mc.name} runs until ${b.end}:00, deadline is ${mc.deadline}:00`);
    }
  });
  rule("Each machine runs exactly its run hours", exact);
  rule("Every block is at least its minimum length", blocks);
  rule("Every machine finishes by its deadline", late);

  let cost = 0;
  const over: string[] = [];
  for (let h = 0; h < 24; h++) {
    const mw = machines.reduce((s, mc, i) => s + (hours[i]?.[h] ? mc.loadMw : 0), 0);
    if (mw > capMw + 1e-9) over.push(`${mw} MW at ${h}:00`);
    cost += mw * (prices[h] ?? Number.NaN);
  }
  rule("Site load stays under the cap in every hour", over);

  let baseCost = 0;
  for (let h = 0; h < 24; h++) {
    baseCost += machines.reduce((s, mc, i) => s + (plan.baseline[i]?.[h] ? mc.loadMw : 0), 0) * (prices[h] ?? Number.NaN);
  }
  const costOff = [];
  if (cost !== plan.cost) costOff.push(`planned ${plan.cost}, prices give ${cost}`);
  if (baseCost !== plan.baselineCost) costOff.push(`today ${plan.baselineCost}, prices give ${baseCost}`);
  rule("Costs re-add up from the prices", costOff);
  rule("Saving is today's cost minus planned cost", plan.saving === baseCost - cost ? [] : [`reported ${plan.saving}`]);

  // Today's schedule may break the cap, so it is only a fair comparison when it does not.
  const fair = plan.baselinePeakMw <= capMw + 1e-9;
  rule("Plan costs no more than today when today respects the cap", !fair || cost <= baseCost ? [] : [`${cost} vs ${baseCost}`]);
  return report;
}

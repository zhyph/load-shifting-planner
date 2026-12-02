import type { Plan } from "./planner";

/**
 * Pre-flight check: re-derive a plan from the raw inputs and list every way it
 * disagrees. An empty list means the plan is safe to show. Does not trust the
 * planner's own arithmetic.
 */
export function checkPlan(
  prices: readonly number[],
  plan: Plan,
  runHours: number,
  loadMw: number,
  deadlineHour: number,
): string[] {
  const problems: string[] = [];
  const { hours } = plan;

  if (hours.length !== runHours) problems.push(`Plan runs ${hours.length} h, expected ${runHours} h.`);
  if (hours.some((h, i) => h !== plan.startHour + i)) problems.push("Run hours are not one contiguous block.");
  if (plan.startHour < 0 || plan.startHour + hours.length > prices.length) {
    problems.push("Run leaves the day.");
  }
  if (plan.startHour + hours.length > deadlineHour) problems.push("Run finishes after the deadline.");

  const sum = (hs: number[]) => hs.reduce((acc, h) => acc + (prices[h] ?? Number.NaN), 0) * loadMw;
  const baselineHours = Array.from({ length: runHours }, (_, i) => plan.baselineStartHour + i);
  if (sum(hours) !== plan.cost) problems.push("Reported cost does not match the prices.");
  if (sum(baselineHours) !== plan.baselineCost) problems.push("Reported baseline cost does not match the prices.");
  if (plan.saving !== plan.baselineCost - plan.cost) problems.push("Saving is not baseline minus planned cost.");
  if (plan.saving < 0) problems.push("Plan is more expensive than the baseline.");
  return problems;
}

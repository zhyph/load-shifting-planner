import { describe, expect, it } from "vitest";
import { PRICES } from "./data";
import { planRun } from "./planner";

describe("planRun", () => {
  it("picks the cheapest contiguous block", () => {
    // Dip at hours 3-4 (1+2). Isolated cheap hour 10 must not win a 2h block.
    const prices = [9, 9, 9, 1, 2, 9, 9, 9, 9, 9, 0, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9];
    const plan = planRun(prices, 2, 1);
    expect(plan.startHour).toBe(3);
    expect(plan.hours).toEqual([3, 4]);
    expect(plan.cost).toBe(3);
    // A tie with the baseline keeps the baseline instead of moving for nothing.
    expect(planRun(Array.from({ length: 24 }, () => 50), 4, 2).startHour).toBe(8);
  });


  it("computes cost as price * load and saving as baseline minus planned", () => {
    const plan = planRun(PRICES, 4, 2);
    const planned = [12, 13, 14, 15].reduce((s, h) => s + (PRICES[h] ?? 0) * 2, 0);
    const baseline = [8, 9, 10, 11].reduce((s, h) => s + (PRICES[h] ?? 0) * 2, 0);
    expect(plan.startHour).toBe(12);
    expect(plan.cost).toBe(planned);
    expect(plan.baselineCost).toBe(baseline);
    expect(plan.saving).toBe(plan.baselineCost - plan.cost);
    expect(plan.saving).toBeGreaterThan(0);
  });

  it("returns the whole day for 24 hours, with zero saving", () => {
    const plan = planRun(PRICES, 24, 2);
    expect(plan.startHour).toBe(0);
    expect(plan.hours).toHaveLength(24);
    expect(plan.baselineStartHour).toBe(0);
    expect(plan.saving).toBe(0);
  });

  it("handles every valid length without crashing", () => {
    for (let n = 1; n <= 24; n++) {
      const plan = planRun(PRICES, n, 2);
      expect(plan.hours).toHaveLength(n);
      expect(plan.saving).toBeGreaterThanOrEqual(0);
    }
  });

  it("respects the finish-by deadline", () => {
    // Unconstrained best 4h block is 12:00-16:00; finishing by 12:00 forces an earlier one.
    const plan = planRun(PRICES, 4, 2, 12);
    expect(plan.startHour + plan.hours.length).toBeLessThanOrEqual(12);
    expect(plan.startHour).toBe(1);
    expect(plan.cost).toBeGreaterThan(planRun(PRICES, 4, 2).cost);
    expect(() => planRun(PRICES, 4, 2, 3)).toThrow(RangeError);
  });

  it("throws on run hours outside 1..24 or not whole", () => {
    for (const bad of [0, -1, 25, 2.5, Number.NaN]) {
      expect(() => planRun(PRICES, bad, 2)).toThrow(RangeError);
    }
  });
});

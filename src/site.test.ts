import { describe, expect, it } from "vitest";
import { PRICES } from "./data";
import { planRun } from "./planner";
import { type Machine, planSite } from "./site";

const m = (over: Partial<Machine> = {}): Machine => ({
  name: "M",
  loadMw: 2,
  runHours: 4,
  minBlock: 4,
  deadline: 24,
  baselineStart: 8,
  ...over,
});
const onCount = (row: boolean[]) => row.filter(Boolean).length;
// Lengths of consecutive "on" runs in a row.
const runs = (row: boolean[]) =>
  row
    .join(",")
    .split("false")
    .map((s) => s.split(",").filter((x) => x === "true").length)
    .filter((n) => n > 0);

describe("planSite", () => {
  it("matches the single-machine planner when there is one contiguous machine and no cap", () => {
    const site = planSite(PRICES, [m()], 100);
    expect(site.cost).toBe(planRun(PRICES, 4, 2).cost);
    expect(site.baselineCost).toBe(planRun(PRICES, 4, 2).baselineCost);
  });

  it("keeps site load under the cap by pushing machines apart", () => {
    const prices = Array.from({ length: 24 }, (_, h) => (h === 5 || h === 6 ? 1 : 10));
    const two = [m({ runHours: 2, minBlock: 2 }), m({ runHours: 2, minBlock: 2 })];
    const free = planSite(prices, two, 100); // both stack on the two cheap hours
    const capped = planSite(prices, two, 2); // only one machine at a time
    expect(free.cost).toBe(2 * (1 + 1) * 2);
    expect(Math.max(...capped.loadByHour)).toBeLessThanOrEqual(2);
    expect(capped.cost).toBeGreaterThan(free.cost);
  });

  it("splits a run into blocks of at least minBlock hours", () => {
    // Cheap hours 2,4,6,8 are isolated; only a split run can take all four.
    const prices = Array.from({ length: 24 }, (_, h) => (h % 2 === 0 && h >= 2 && h <= 8 ? 1 : 50));
    const split = planSite(prices, [m({ minBlock: 1 })], 100);
    const blocky = planSite(prices, [m({ minBlock: 2 })], 100);
    expect(split.cost).toBe(4 * 1 * 2);
    expect(blocky.cost).toBeGreaterThan(split.cost);
    const row = blocky.hours[0] ?? [];
    expect(onCount(row)).toBe(4);
    expect(Math.min(...runs(row))).toBeGreaterThanOrEqual(2);
  });

  it("rejects schedules that cannot exist", () => {
    expect(() => planSite(PRICES, [m({ deadline: 3 })], 100)).toThrow(RangeError);
    expect(() => planSite(PRICES, [m({ loadMw: 5 })], 4)).toThrow(RangeError);
    expect(() => planSite(PRICES, [m({ minBlock: 5 })], 100)).toThrow(RangeError);
  });
});

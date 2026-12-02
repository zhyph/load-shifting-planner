import { describe, expect, it } from "vitest";
import { DEFAULT_CAP_MW, DEFAULT_MACHINES, PRICES } from "./data";
import { checkSite } from "./guardrail";
import { planSite } from "./site";

const plan = planSite(PRICES, DEFAULT_MACHINES, DEFAULT_CAP_MW);

describe("checkSite", () => {
  it("passes a real plan on all rules", () => {
    const r = checkSite(PRICES, plan);
    expect(r.failed).toEqual([]);
    expect(r.passed).toHaveLength(7);
  });

  it("flags a reported cost that the prices do not support", () => {
    const r = checkSite(PRICES, { ...plan, cost: plan.cost + 1 });
    expect(r.failed).toHaveLength(1);
    expect(r.failed[0]).toMatch(/^Costs re-add up/);
  });

  it("flags a cap breach and a missed deadline", () => {
    // Put the second machine on the first machine's hours: 5 MW against a 4 MW cap.
    const stacked = { ...plan, hours: [plan.hours[0] ?? [], plan.hours[0] ?? []] };
    expect(checkSite(PRICES, stacked).failed.some((f) => f.startsWith("Site load"))).toBe(true);

    const tight = { ...plan, machines: plan.machines.map((m) => ({ ...m, deadline: 1 })) };
    expect(checkSite(PRICES, tight).failed.some((f) => f.startsWith("Every machine finishes"))).toBe(true);
  });
});

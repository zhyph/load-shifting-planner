import { describe, expect, it } from "vitest";
import { PRICES } from "./data";
import { checkPlan } from "./guardrail";
import { planRun } from "./planner";

const plan = planRun(PRICES, 4, 2, 24);

describe("checkPlan", () => {
  it("passes a real plan", () => {
    expect(checkPlan(PRICES, plan, 4, 2, 24)).toEqual([]);
  });

  it("flags a wrong cost, a plan past the deadline and a worse-than-baseline plan", () => {
    expect(checkPlan(PRICES, { ...plan, cost: plan.cost + 1, saving: plan.saving - 1 }, 4, 2, 24)).toEqual([
      "Reported cost does not match the prices.",
    ]);
    // Same plan, but the caller says the job had to finish by 12:00.
    expect(checkPlan(PRICES, plan, 4, 2, 12)).toEqual(["Run finishes after the deadline."]);
    const worse = { ...plan, startHour: 18, hours: [18, 19, 20, 21], cost: 1202, saving: 938 - 1202 };
    expect(checkPlan(PRICES, worse, 4, 2, 24)).toContain("Plan is more expensive than the baseline.");
  });
});

# Load shifting planner

Small demo: for one fake factory day, find the cheapest contiguous block for a flexible machine and explain the choice in plain language.

Demo with invented data and a simple rule, not a forecast.

Stack: Vite, React, TypeScript (strict), Recharts, Vitest.

    npm install
    npm test
    npm run dev

## How this was built

Built in one Claude Code session from this brief: a 30-minute "Load shifting planner" demo (Vite, React, strict TypeScript, Recharts, Vitest), no LLM calls, no backend. Planner first as a pure function with 3 to 5 tests, tests green before any UI, then one screen with a chart, a plain-language "why" panel and two live inputs.

One thing corrected after the first output: the first planner picked the earliest cheapest block even when it tied with the baseline. With flat prices it "moved" the run to 00:00 and reported a plan with zero saving. Fix: a tie with the baseline keeps the baseline (covered in the first planner test).

Added after review feedback that the planner was too trivial: a finish-by deadline (with a test) and a pre-flight check (`src/guardrail.ts`). The check re-derives the plan from the raw prices and withholds it if it is not contiguous, misses the deadline, or its cost and saving do not re-add up.

# Load shifting planner

Small demo: for one fake factory day, find the cheapest contiguous block for a flexible machine and explain the choice in plain language.

Demo with invented data and a simple rule, not a forecast.

Stack: Vite, React, TypeScript (strict), Recharts, Vitest.

    npm install
    npm test
    npm run dev

## What it does

![Today vs plan](docs/screenshot.png)

Two flexible machines share a site peak cap. Each has a load, total run hours, a minimum block length and a finish-by hour. The planner finds the cheapest schedule that meets all of that, using dynamic programming over the 24 hours (exact, not a heuristic). Today's schedule starts both machines at 08:00, which breaks the cap, and the page shows that next to the plan.

- `src/site.ts`: the planner. `src/planner.ts`: the single-machine reference it is tested against.
- `src/guardrail.ts`: pre-flight check that re-derives a plan from the raw prices. The page withholds a plan that fails it.
- `src/explain.ts`: optional LLM explanation. The model sees only the plan facts. Any number or time in its answer that is not in the facts is rejected, retried once, then replaced by the built-in text.
- LLM key: bring your own (Gemini or OpenRouter free key). It stays in the tab's memory and goes only to the provider. A static site cannot hide a key, so none is bundled.

## Limits

- Hourly steps over one day, with invented prices. Not a forecast.
- No ramp rates or start-up costs. Machines switch on and off freely, apart from the minimum block.
- Today's schedule ignores the cap on purpose, so the page can show the breach the plan removes.
- Only the explanation text can use an LLM. The plan itself never depends on one.
- The "Simulate a bad answer" button shows the figure check without a key: the first reply invents a number, the check rejects it, the retry passes.

## How this was built

See [PROMPTS.md](PROMPTS.md) for the prompts and what was corrected after each.

# Development log

This demo was built with Claude Code. This log records each instruction given, what it produced, and the corrections made along the way.

## 1. Initial brief

A 30-minute demo, "Load shifting planner", using Vite, React, strict TypeScript, Recharts and Vitest, with no LLM calls, backend or network access.

- **Scope:** 24 hourly prices for one fake factory day, a flexible 2 MW machine that runs 4 hours, and a pure `planRun` function written first with 3 to 5 tests. The UI is one screen with a price chart, a "Why this plan" panel and two live inputs.
- **Process:** the UI/UX skills were consulted before any UI code was written.
- **Outcome:** the planner and tests were green before the UI was started.
- **Correction:** the first planner picked the earliest cheapest block even when it tied with the baseline, so with flat prices it reported a move with zero saving. A tie with the baseline now keeps the baseline.

## 2. Publication

Published as a public repository, with the production build served from the `gh-pages` branch.

## 3. Review feedback

External feedback described the planner as a trivial sliding window with no agent component and no visible process. It suggested a real constraint, a README process note and a pre-flight check.

- **Outcome:** added a finish-by deadline with a test, and a first version of the pre-flight check.

## 4. Planner upgrade, LLM explanation and presentation

Instructions: build a more realistic planner, allow a free LLM API key, and present the result more clearly.

- **Planner:** two machines share a site peak cap. Each has a load, total run hours, a minimum block length and a deadline. The schedule is solved exactly by dynamic programming and cross-checked against the single-machine planner in a test.
- **Guardrail:** the pre-flight check re-derives every claim of a plan from the raw prices and withholds the plan if any rule fails.
- **LLM explanation:** optional and limited to the explanation text. The model receives only the plan facts. Any number or time in its answer that is not in those facts causes a rejection, one retry, and then a fallback to the built-in text.
- **Presentation:** machine cards, summary figures, a price chart with each machine's run lanes, and side-by-side "today" and "plan" load charts against the cap.
- **Correction:** an early guardrail test altered two fields but asserted a single failure, so it failed on its own fixture. It was narrowed to one change.
- **Test validation:** the new planner tests were checked by deliberately disabling the cap check and the minimum-block check. Both runs failed with wrong values rather than crashes.

## 5. API key handling

A static site cannot conceal an API key. The LLM feature is therefore bring-your-own-key: the visitor pastes a key, it is held in memory only, and it is sent only to the provider. The page is fully usable without it.

## 6. Polish

- Added a "Simulate a bad answer" control that demonstrates the figure check without a key.
- Added a README screenshot and a limits section.
- Updated the banner to "Demo with invented data, not a forecast", since the planner is now an exact optimiser.

## Verification status

The request formats for both LLM providers were checked against provider documentation and a mocked `fetch` test. A live Gemini call was confirmed working by the repository owner.

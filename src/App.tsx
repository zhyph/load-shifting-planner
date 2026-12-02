import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DEFAULT_LOAD_MW, DEFAULT_RUN_HOURS, PRICES } from "./data";
import { checkPlan } from "./guardrail";
import { type Plan, planRun } from "./planner";

const PLAN_COLOR = "#0b7a75";
const BASE_COLOR = "#b45309";

// Step line: each price holds for its hour. Hour 24 repeats the last price to close the final step.
const SERIES = [...PRICES, PRICES[PRICES.length - 1] ?? 0].map((price, hour) => ({ hour, price }));

const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
const range = (start: number, len: number) => `${hh(start)}-${hh(start + len)}`;
const eur = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });
const avg = new Intl.NumberFormat("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

type Result = { plan: Plan; problems: string[] } | { error: string };

function parse(raw: string): number {
  return raw.trim() === "" ? Number.NaN : Number(raw);
}

function explain(plan: Plan, loadMw: number): string[] {
  const n = plan.hours.length;
  const base = range(plan.baselineStartHour, n);
  const cost = `Running ${loadMw} MW for ${n} h costs`;
  if (plan.saving <= 0) {
    return [
      `The baseline window ${base} is already the cheapest ${n}-hour block, so the run stays there.`,
      `Average price in that window is ${avg.format(plan.avgPrice)} EUR/MWh.`,
      `${cost} ${eur.format(plan.cost)} EUR. Nothing to save.`,
    ];
  }
  const pct = Math.round((plan.saving / plan.baselineCost) * 100);
  return [
    `Moved the run from ${base} to ${range(plan.startHour, n)}, the cheapest contiguous ${n}-hour block of the day.`,
    `Average price falls from ${avg.format(plan.baselineAvgPrice)} to ${avg.format(plan.avgPrice)} EUR/MWh.`,
    `${cost} ${eur.format(plan.cost)} EUR instead of ${eur.format(plan.baselineCost)} EUR, a saving of ${eur.format(plan.saving)} EUR (${pct}%).`,
  ];
}

export default function App() {
  const [runRaw, setRunRaw] = useState(String(DEFAULT_RUN_HOURS));
  const [loadRaw, setLoadRaw] = useState(String(DEFAULT_LOAD_MW));
  const [deadlineRaw, setDeadlineRaw] = useState("24");
  const runHours = parse(runRaw);
  const loadMw = parse(loadRaw);
  const deadline = parse(deadlineRaw);

  const result = useMemo((): Result => {
    try {
      const plan = planRun(PRICES, runHours, loadMw, deadline);
      return { plan, problems: checkPlan(PRICES, plan, runHours, loadMw, deadline) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Invalid input." };
    }
  }, [runHours, loadMw, deadline]);
  const plan = "plan" in result && result.problems.length === 0 ? result.plan : undefined;
  const n = plan?.hours.length ?? 0;

  return (
    <main>
      <header>
        <h1>Load shifting planner</h1>
        <p className="note">Demo with invented data and a simple rule, not a forecast.</p>
      </header>

      <section className="controls" aria-label="Machine settings">
        <label>
          Run hours
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={24}
            step={1}
            value={runRaw}
            onChange={(e) => setRunRaw(e.target.value)}
            aria-invalid={"error" in result}
          />
        </label>
        <label>
          Load (MW)
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step={0.5}
            value={loadRaw}
            onChange={(e) => setLoadRaw(e.target.value)}
            aria-invalid={"error" in result}
          />
        </label>
        <label>
          Finish by (hour)
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={24}
            step={1}
            value={deadlineRaw}
            onChange={(e) => setDeadlineRaw(e.target.value)}
            aria-invalid={"error" in result}
          />
        </label>
        {"error" in result && (
          <p className="error" role="alert">
            {result.error}
          </p>
        )}
      </section>

      <div className="grid">
        <section className="card" aria-label="Hourly prices">
          <h2>Electricity price, one fake day</h2>
          <ul className="legend">
            <li>
              <span className="sw line" /> Price (EUR/MWh)
            </li>
            <li>
              <span className="sw" style={{ background: `${PLAN_COLOR}33`, borderColor: PLAN_COLOR }} /> Planned run
            </li>
            <li>
              <span
                className="sw dashed"
                style={{ background: `${BASE_COLOR}29`, borderColor: BASE_COLOR }}
              />{" "}
              Baseline run
            </li>
          </ul>
          <div
            className="chart"
            role="img"
            aria-label={
              plan
                ? `Line chart of hourly prices. Planned run ${range(plan.startHour, n)}, baseline run ${range(plan.baselineStartHour, n)}.`
                : "Line chart of hourly prices."
            }
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={SERIES} margin={{ top: 16, right: 16, bottom: 28, left: 8 }}>
                <CartesianGrid stroke="#e5e7eb" vertical={false} />
                <XAxis
                  type="number"
                  dataKey="hour"
                  domain={[0, 24]}
                  ticks={[0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24]}
                  tickFormatter={hh}
                  tick={{ fill: "#565e6c", fontSize: 12 }}
                  label={{ value: "Hour of day", position: "insideBottom", offset: -18, fill: "#565e6c" }}
                />
                <YAxis
                  domain={[0, 200]}
                  ticks={[0, 50, 100, 150, 200]}
                  tick={{ fill: "#565e6c", fontSize: 12 }}
                  label={{ value: "EUR/MWh", angle: -90, position: "insideLeft", fill: "#565e6c" }}
                />
                {plan && (
                  <ReferenceArea
                    x1={plan.baselineStartHour}
                    x2={plan.baselineStartHour + n}
                    fill={BASE_COLOR}
                    fillOpacity={0.16}
                    stroke={BASE_COLOR}
                    strokeDasharray="5 4"
                    label={{ value: "Baseline", position: "insideBottom", fill: BASE_COLOR, fontSize: 13, fontWeight: 600 }}
                    ifOverflow="visible"
                  />
                )}
                {plan && (
                  <ReferenceArea
                    x1={plan.startHour}
                    x2={plan.startHour + n}
                    fill={PLAN_COLOR}
                    fillOpacity={0.2}
                    stroke={PLAN_COLOR}
                    label={{ value: "Planned", position: "insideTop", fill: PLAN_COLOR, fontSize: 13, fontWeight: 600 }}
                    ifOverflow="visible"
                  />
                )}
                {deadline < 24 && deadline >= 1 && (
                  <ReferenceLine x={deadline} stroke="#565e6c" strokeDasharray="2 3" label={{ value: "Deadline", position: "top", fill: "#565e6c", fontSize: 12 }} />
                )}
                <Tooltip
                  formatter={(v) => [`${v} EUR/MWh`, "Price"]}
                  labelFormatter={(h) => {
                    const start = Math.min(Number(h), 23);
                    return range(start, 1);
                  }}
                />
                <Line
                  type="stepAfter"
                  dataKey="price"
                  stroke="#1f2937"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <aside className="card why" aria-live="polite">
          <h2>Why this plan</h2>
          {plan ? (
            <>
              {explain(plan, loadMw).map((s) => (
                <p key={s}>{s}</p>
              ))}
              <p className="muted">Pre-flight check passed: block is contiguous, meets the deadline, and costs re-add up.</p>
            </>
          ) : "problems" in result ? (
            <p className="error">Plan withheld, pre-flight check failed: {result.problems.join(" ")}</p>
          ) : (
            <p className="muted">Enter valid values to see a plan.</p>
          )}
        </aside>
      </div>
    </main>
  );
}

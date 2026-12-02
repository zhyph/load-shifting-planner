import { type ReactNode, useMemo, useState } from "react";
import { COLORS, LoadChart, PriceChart } from "./Charts";
import { ExplainPanel } from "./ExplainPanel";
import { DEFAULT_CAP_MW, DEFAULT_MACHINES, PRICES } from "./data";
import { eur } from "./format";
import { checkSite, type Report } from "./guardrail";
import { type Machine, planSite, type SitePlan } from "./site";

type Raw = { loadMw: string; runHours: string; minBlock: string; deadline: string };
type Result = { plan: SitePlan; report: Report } | { error: string };

const toRaw = (m: Machine): Raw => ({ loadMw: String(m.loadMw), runHours: String(m.runHours), minBlock: String(m.minBlock), deadline: String(m.deadline) });
const parse = (raw: string) => (raw.trim() === "" ? Number.NaN : Number(raw));

function Field(props: { label: string; value: string; onChange: (v: string) => void; step?: number }) {
  return (
    <label>
      {props.label}
      <input type="number" inputMode="decimal" min={0} step={props.step ?? 1} value={props.value} onChange={(e) => props.onChange(e.target.value)} />
    </label>
  );
}

function Stat({ label, children, tone }: { label: string; children: ReactNode; tone?: "ok" | "bad" }) {
  return (
    <div className={`stat ${tone ?? ""}`}>
      <span className="stat-label">{label}</span>
      {children}
    </div>
  );
}

export default function App() {
  const [raws, setRaws] = useState<Raw[]>(DEFAULT_MACHINES.map(toRaw));
  const [capRaw, setCapRaw] = useState(String(DEFAULT_CAP_MW));

  const result = useMemo((): Result => {
    try {
      const machines = DEFAULT_MACHINES.map((m, i) => ({
        ...m,
        loadMw: parse(raws[i]?.loadMw ?? ""),
        runHours: parse(raws[i]?.runHours ?? ""),
        minBlock: parse(raws[i]?.minBlock ?? ""),
        deadline: parse(raws[i]?.deadline ?? ""),
      }));
      const plan = planSite(PRICES, machines, parse(capRaw));
      return { plan, report: checkSite(PRICES, plan) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Invalid input." };
    }
  }, [raws, capRaw]);

  const set = (i: number, key: keyof Raw, v: string) => setRaws((rs) => rs.map((r, j) => (j === i ? { ...r, [key]: v } : r)));
  const ready = "plan" in result && result.report.failed.length === 0 ? result : null;
  const plan = ready?.plan;

  return (
    <main>
      <header>
        <h1>Load shifting planner</h1>
        <p className="note">Demo with invented data and a simple rule, not a forecast.</p>
      </header>

      <section className="controls" aria-label="Machines and site cap">
        {DEFAULT_MACHINES.map((m, i) => (
          <fieldset key={m.name} className="card machine" style={{ borderTopColor: COLORS[i] }}>
            <legend>{m.name}</legend>
            <Field label="Load (MW)" step={0.5} value={raws[i]?.loadMw ?? ""} onChange={(v) => set(i, "loadMw", v)} />
            <Field label="Run hours" value={raws[i]?.runHours ?? ""} onChange={(v) => set(i, "runHours", v)} />
            <Field label="Min block (h)" value={raws[i]?.minBlock ?? ""} onChange={(v) => set(i, "minBlock", v)} />
            <Field label="Finish by (hour)" value={raws[i]?.deadline ?? ""} onChange={(v) => set(i, "deadline", v)} />
          </fieldset>
        ))}
        <fieldset className="card machine cap">
          <legend>Site</legend>
          <Field label="Peak cap (MW)" step={0.5} value={capRaw} onChange={setCapRaw} />
          <p className="muted small">Total load of all machines may not exceed this in any hour.</p>
        </fieldset>
      </section>

      {"error" in result && (
        <p className="error" role="alert">
          {result.error}
        </p>
      )}
      {"plan" in result && result.report.failed.length > 0 && (
        <p className="error" role="alert">
          Plan withheld, pre-flight check failed: {result.report.failed.join(" | ")}
        </p>
      )}

      {plan && ready && (
        <>
          <section className="stats" aria-label="Summary">
            <Stat label="Energy cost" tone={plan.saving >= 0 ? "ok" : undefined}>
              <strong>{eur(plan.cost)} EUR</strong>
              <span>today {eur(plan.baselineCost)} EUR, {plan.saving >= 0 ? "saving" : "extra"} {eur(Math.abs(plan.saving))} EUR</span>
            </Stat>
            <Stat label="Peak site load" tone="ok">
              <strong>{plan.peakMw} MW</strong>
              <span>today {plan.baselinePeakMw} MW{plan.baselinePeakMw > plan.capMw ? `, over the ${plan.capMw} MW cap` : ", within the cap"}</span>
            </Stat>
            <Stat label="Pre-flight check" tone="ok">
              <strong>{ready.report.passed.length} of {ready.report.passed.length} passed</strong>
              <span>plan is re-checked against the raw prices</span>
            </Stat>
          </section>

          <div className="grid">
            <div className="left">
              <section className="card" aria-label="Prices and planned runs">
                <h2>Price and when each machine runs</h2>
                <ul className="legend">
                  <li><span className="sw line" /> Price (EUR/MWh)</li>
                  {plan.machines.map((m, i) => (
                    <li key={m.name}><span className="sw" style={{ background: COLORS[i] }} /> {m.name}</li>
                  ))}
                </ul>
                <PriceChart plan={plan} />
              </section>
              <div className="pair">
                <section className="card" aria-label="Today's site load">
                  <h2>Today <span className={`badge ${plan.baselinePeakMw > plan.capMw ? "bad" : "ok"}`}>peak {plan.baselinePeakMw} MW{plan.baselinePeakMw > plan.capMw ? ", over cap" : ", within cap"}</span></h2>
                  <LoadChart plan={plan} which="today" />
                </section>
                <section className="card" aria-label="Planned site load">
                  <h2>Plan <span className="badge ok">peak {plan.peakMw} MW, within cap</span></h2>
                  <LoadChart plan={plan} which="plan" />
                </section>
              </div>
            </div>
            <ExplainPanel plan={plan} report={ready.report} />
          </div>
        </>
      )}
    </main>
  );
}

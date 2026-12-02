import { useState } from "react";
import { type Ask, type Explanation, explain, templateExplanation } from "./explain";
import type { Report } from "./guardrail";
import { DEFAULT_MODEL, makeAsk, type Provider } from "./llm";
import type { SitePlan } from "./site";

export function ExplainPanel({ plan, report }: { plan: SitePlan; report: Report }) {
  const [provider, setProvider] = useState<Provider>("gemini");
  const [model, setModel] = useState(DEFAULT_MODEL.gemini);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ planKey: string; result: Explanation; label: string } | null>(null);

  const planKey = JSON.stringify([plan.machines, plan.hours, plan.capMw, plan.cost]);
  const result = done?.planKey === planKey ? done.result : null;
  const llm = result?.source === "llm" ? result : null;

  async function run(ask: Ask, label: string) {
    setBusy(true);
    setDone({ planKey, result: await explain(plan, ask), label });
    setBusy(false);
  }

  // No key needed: the first answer invents a figure, the second is correct.
  const simulate = () => {
    let calls = 0;
    return run(async () => (calls++ === 0 ? "Both machines move and you save 999 EUR." : templateExplanation(plan)), "a simulated model");
  };

  return (
    <aside className="card why" aria-live="polite">
      <h2>Why this plan</h2>
      <p>{llm ? llm.text : templateExplanation(plan)}</p>
      <p className="muted small">
        {llm ? `Written by ${done?.label === "a simulated model" ? done.label : model}. ${llm.rejected.map((r, i) => `Attempt ${i + 1} rejected, figures not in the plan: ${r.join(", ")}. `).join("")}${llm.note}` : "Built-in text, generated from the plan numbers."}
      </p>
      {result && !llm && <p className="error small">{result.note}</p>}

      <h3>Pre-flight check: {report.passed.length} of {report.passed.length + report.failed.length} passed</h3>
      <ul className="checks">
        {report.passed.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>

      <details>
        <summary>Write the explanation with an LLM</summary>
        <p className="muted small">
          Optional. Paste your own free key (Gemini from aistudio.google.com, or OpenRouter). It stays in this tab's memory and is sent only to the provider. The model gets the plan facts, and any answer with a number or time that is not in the plan is rejected and retried once.
        </p>
        <label>
          Provider
          <select
            value={provider}
            onChange={(e) => {
              const p = e.target.value as Provider;
              setProvider(p);
              setModel(DEFAULT_MODEL[p]);
            }}
          >
            <option value="gemini">Gemini</option>
            <option value="openrouter">OpenRouter</option>
          </select>
        </label>
        <label>
          Model
          <input type="text" value={model} onChange={(e) => setModel(e.target.value)} spellCheck={false} />
        </label>
        <label>
          API key
          <input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" spellCheck={false} />
        </label>
        <button type="button" onClick={() => run(makeAsk(provider, model.trim(), key.trim()), model)} disabled={busy || key.trim() === "" || model.trim() === ""}>
          {busy ? "Writing..." : "Write with LLM"}
        </button>
        <button type="button" className="ghost" onClick={simulate} disabled={busy}>
          Simulate a bad answer (no key)
        </button>
      </details>
    </aside>
  );
}

import { blocksText, eur, hh } from "./format";
import type { SitePlan } from "./site";

export type Ask = (system: string, user: string) => Promise<string>;

export interface Explanation {
  text: string;
  source: "llm" | "template";
  attempts: number;
  /** Figures rejected on each failed attempt, in order. */
  rejected: string[][];
  /** Why the LLM text was not used, or how it was verified. */
  note: string;
}

const pct = (plan: SitePlan) => (plan.baselineCost > 0 ? Math.round((Math.abs(plan.saving) / plan.baselineCost) * 100) : 0);

/** The only numbers and times an explanation may use. Also what the LLM is given. */
export function facts(plan: SitePlan): string {
  const lines = [`Site cap: ${plan.capMw} MW.`];
  plan.machines.forEach((mc, i) => {
    lines.push(
      `${mc.name}: ${mc.loadMw} MW, ${mc.runHours} h in total, blocks of at least ${mc.minBlock} h, finish by ${hh(mc.deadline)}. ` +
        `Today: ${blocksText(plan.baseline[i] ?? [])}. Plan: ${blocksText(plan.hours[i] ?? [])}.`,
    );
  });
  lines.push(`Peak site load today: ${plan.baselinePeakMw} MW. Planned: ${plan.peakMw} MW.`);
  lines.push(
    `Energy cost today: ${eur(plan.baselineCost)} EUR. Planned: ${eur(plan.cost)} EUR. ` +
      `${plan.saving >= 0 ? "Saving" : "Extra cost"}: ${eur(Math.abs(plan.saving))} EUR (${pct(plan)}%).`,
  );
  return lines.join("\n");
}

export function templateExplanation(plan: SitePlan): string {
  const moves = plan.machines.map((mc, i) => {
    const was = blocksText(plan.baseline[i] ?? []);
    const now = blocksText(plan.hours[i] ?? []);
    return was === now ? `${mc.name} stays at ${now}` : `${mc.name} moves from ${was} to ${now}`;
  });
  const peak =
    plan.baselinePeakMw > plan.capMw
      ? `Today the site peaks at ${plan.baselinePeakMw} MW, above the ${plan.capMw} MW cap; the plan peaks at ${plan.peakMw} MW.`
      : `The plan peaks at ${plan.peakMw} MW against a ${plan.capMw} MW cap.`;
  const money =
    plan.saving > 0
      ? `Energy cost falls from ${eur(plan.baselineCost)} to ${eur(plan.cost)} EUR, a saving of ${eur(plan.saving)} EUR (${pct(plan)}%).`
      : plan.saving < 0
        ? `Energy cost rises from ${eur(plan.baselineCost)} to ${eur(plan.cost)} EUR (${eur(-plan.saving)} EUR more) to stay within the cap.`
        : `Energy cost is unchanged at ${eur(plan.cost)} EUR.`;
  return `${moves.join("; ")}. ${peak} ${money}`;
}

const numbersIn = (text: string) => {
  const times = [...text.matchAll(/(\d{1,2}):(\d{2})/g)].map((m) => `${Number(m[1])}:${m[2]}`);
  const rest = text.replace(/\d{1,2}:\d{2}/g, " ");
  const nums = [...rest.matchAll(/\d+(?:,\d{3})*(?:\.\d+)?/g)].map((m) => String(Number(m[0].replace(/,/g, ""))));
  return { times, nums };
};

/** Numbers and times in `text` that do not appear in `source`. Empty means every figure is grounded. */
export function ungrounded(text: string, source: string): string[] {
  const ok = numbersIn(source);
  const got = numbersIn(text);
  return [...got.times.filter((t) => !ok.times.includes(t)), ...got.nums.filter((n) => !ok.nums.includes(n))];
}

const SYSTEM =
  "You explain a factory load-shifting schedule to a plant manager. Use only the facts you are given. " +
  "Copy every number and time exactly as written, and never calculate a new number. " +
  "Write 3 short plain sentences, no markdown, no lists.";

/**
 * Propose, verify, repair: ask the model, reject any answer with a figure that is
 * not in the plan facts, give it one chance to repair, otherwise use the template.
 */
export async function explain(plan: SitePlan, ask: Ask): Promise<Explanation> {
  const source = facts(plan);
  const rejected: string[][] = [];
  const fallback = (attempts: number, note: string): Explanation => ({
    text: templateExplanation(plan),
    source: "template",
    attempts,
    rejected,
    note,
  });
  let feedback = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    let text: string;
    try {
      text = await ask(SYSTEM, `Facts:\n${source}${feedback}`);
    } catch (e) {
      return fallback(attempt, `LLM call failed (${e instanceof Error ? e.message : "unknown error"}). Showing the built-in text.`);
    }
    const bad = ungrounded(text, source);
    if (bad.length > 0) rejected.push(bad);
    if (bad.length === 0 && text.length <= 700) {
      return { text, source: "llm", attempts: attempt, rejected, note: `Every number and time matched the plan (attempt ${attempt}).` };
    }
    feedback =
      bad.length > 0
        ? `\n\nYour previous answer used figures that are not in the facts: ${bad.join(", ")}. Rewrite it using only figures from the facts.`
        : "\n\nYour previous answer was too long. Use 3 short sentences.";
  }
  return fallback(2, "The LLM text was rejected twice (figures not in the plan). Showing the built-in text.");
}

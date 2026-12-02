import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PRICES } from "./data";
import { hh } from "./format";
import { blocksOf, type SitePlan } from "./site";

export const COLORS = ["#0b7a75", "#c2410c"];
const CAP_COLOR = "#b91c1c";
const INK = "#565e6c";
const tick = { fill: INK, fontSize: 12 };

// Step line: each price holds for its hour. Hour 24 repeats the last price to close the final step.
const SERIES = [...PRICES, PRICES[PRICES.length - 1] ?? 0].map((price, hour) => ({ hour, price }));

/** Prices, with one thin lane per machine under the line showing when it runs in the plan. */
export function PriceChart({ plan }: { plan: SitePlan }) {
  return (
    <div className="chart price" role="img" aria-label="Hourly prices with each machine's planned run hours shown in lanes under the line.">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={SERIES} margin={{ top: 8, right: 12, bottom: 22, left: 4 }}>
          <CartesianGrid stroke="#e5e7eb" vertical={false} />
          <XAxis type="number" dataKey="hour" domain={[0, 24]} ticks={[0, 4, 8, 12, 16, 20, 24]} tickFormatter={hh} tick={tick} label={{ value: "Hour of day", position: "insideBottom", offset: -16, fill: INK }} />
          <YAxis domain={[0, 200]} ticks={[0, 50, 100, 150, 200]} tick={tick} label={{ value: "EUR/MWh", angle: -90, position: "insideLeft", fill: INK }} />
          {plan.machines.flatMap((mc, i) =>
            blocksOf(plan.hours[i] ?? []).map((b) => (
              <ReferenceArea key={`${mc.name}-${b.start}`} x1={b.start} x2={b.end} y1={i * 14} y2={i * 14 + 11} fill={COLORS[i]} fillOpacity={0.95} stroke="none" ifOverflow="visible" />
            )),
          )}
          <Tooltip formatter={(v) => [`${v} EUR/MWh`, "Price"]} labelFormatter={(h) => `${hh(Math.min(Number(h), 23))}-${hh(Math.min(Number(h), 23) + 1)}`} />
          <Line type="stepAfter" dataKey="price" stroke="#1f2937" strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Stacked site load per hour against the cap, for today's schedule or the planned one. */
export function LoadChart({ plan, which }: { plan: SitePlan; which: "today" | "plan" }) {
  const rows = which === "today" ? plan.baseline : plan.hours;
  const data = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    ...Object.fromEntries(plan.machines.map((mc, i) => [`m${i}`, rows[i]?.[hour] ? mc.loadMw : 0])),
  }));
  const top = Math.ceil(Math.max(plan.capMw, plan.peakMw, plan.baselinePeakMw)) + 1;
  return (
    <div className="chart load" role="img" aria-label={`Site load per hour, ${which === "today" ? "today's schedule" : "planned schedule"}, against the ${plan.capMw} MW cap.`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 14, right: 8, bottom: 6, left: 0 }} barCategoryGap="8%">
          <CartesianGrid stroke="#e5e7eb" vertical={false} />
          <XAxis dataKey="hour" tickFormatter={hh} interval={3} tick={tick} />
          <YAxis domain={[0, top]} allowDecimals={false} tick={tick} width={28} />
          {plan.machines.map((mc, i) => (
            <Bar key={mc.name} dataKey={`m${i}`} name={mc.name} stackId="load" fill={COLORS[i]} isAnimationActive={false} />
          ))}
          <ReferenceLine y={plan.capMw} stroke={CAP_COLOR} strokeWidth={2} strokeDasharray="6 4" label={{ value: `Cap ${plan.capMw} MW`, position: "insideTopRight", fill: CAP_COLOR, fontSize: 12, fontWeight: 600 }} />
          <Tooltip formatter={(v, name) => [`${v} MW`, name]} labelFormatter={(h) => `${hh(Number(h))}-${hh(Number(h) + 1)}`} cursor={{ fill: "#0000000d" }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

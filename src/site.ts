export interface Machine {
  name: string;
  loadMw: number;
  /** Total hours the machine must run in the day. */
  runHours: number;
  /** Every block of running hours must be at least this long (1 = fully splittable). */
  minBlock: number;
  /** Must be finished by this hour (1..24). */
  deadline: number;
  /** Today's start hour; the baseline runs runHours from here, ignoring the cap. */
  baselineStart: number;
}

export interface SitePlan {
  machines: Machine[];
  /** hours[i][h] = machine i runs in hour h. */
  hours: boolean[][];
  baseline: boolean[][];
  loadByHour: number[];
  baselineLoadByHour: number[];
  cost: number;
  baselineCost: number;
  saving: number;
  peakMw: number;
  baselinePeakMw: number;
  capMw: number;
}

/** Consecutive runs of true hours as [start, end) pairs. */
export function blocksOf(row: boolean[]): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  row.forEach((on, h) => {
    const last = out[out.length - 1];
    if (!on) return;
    if (last && last.end === h) last.end = h + 1;
    else out.push({ start: h, end: h + 1 });
  });
  return out;
}

export const siteLoad = (machines: readonly Machine[], hours: boolean[][]): number[] =>
  Array.from({ length: 24 }, (_, h) =>
    machines.reduce((sum, mc, i) => sum + (hours[i]?.[h] ? mc.loadMw : 0), 0),
  );

export const siteCost = (prices: readonly number[], load: number[]): number =>
  load.reduce((sum, mw, h) => sum + mw * (prices[h] ?? Number.NaN), 0);

interface State {
  cost: number;
  prev: State | null;
  on: boolean[];
  used: number[];
  run: number[];
}

function validate(machines: readonly Machine[], capMw: number): void {
  if (!Number.isFinite(capMw) || capMw < 0) throw new RangeError("Site cap must be 0 MW or more.");
  for (const mc of machines) {
    const whole = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi;
    if (!Number.isFinite(mc.loadMw) || mc.loadMw < 0) throw new RangeError(`${mc.name}: load must be 0 MW or more.`);
    if (!whole(mc.deadline, 1, 24)) throw new RangeError(`${mc.name}: finish-by must be a whole hour from 1 to 24.`);
    if (!whole(mc.runHours, 1, 24)) throw new RangeError(`${mc.name}: run hours must be a whole number from 1 to 24.`);
    if (mc.runHours > mc.deadline) throw new RangeError(`${mc.name}: ${mc.runHours} h do not fit before ${mc.deadline}:00.`);
    if (!whole(mc.minBlock, 1, mc.runHours)) throw new RangeError(`${mc.name}: min block must be a whole number from 1 to its run hours.`);
    if (mc.loadMw > capMw) throw new RangeError(`${mc.name}: its load alone is above the site cap.`);
  }
}

/**
 * Exact minimum-cost schedule by dynamic programming over the 24 hours.
 * State per machine = (hours used so far, length of the current block capped at minBlock);
 * only reachable states are kept. Constraints: exact run hours, blocks of at least
 * minBlock, deadline, and total site load <= capMw in every hour.
 * ponytail: joint state grows with run hours x min block per machine, fine for 2 machines.
 */
function solve(prices: readonly number[], machines: readonly Machine[], capMw: number): boolean[][] {
  const n = machines.length;
  const key = (used: number[], run: number[]) =>
    machines.reduce((k, mc, i) => k * (mc.runHours + 1) * (mc.minBlock + 1) + (used[i] ?? 0) * (mc.minBlock + 1) + (run[i] ?? 0), 0);

  const zeros = machines.map(() => 0);
  let layer = new Map<number, State>([[0, { cost: 0, prev: null, on: [], used: zeros, run: zeros }]]);

  for (let h = 0; h < 24; h++) {
    const next = new Map<number, State>();
    for (const st of layer.values()) {
      for (let mask = 0; mask < 1 << n; mask++) {
        const on = machines.map((_, i) => ((mask >> i) & 1) === 1);
        const load = machines.reduce((s, mc, i) => s + (on[i] ? mc.loadMw : 0), 0);
        if (load > capMw + 1e-9) continue;
        const used: number[] = [];
        const run: number[] = [];
        let ok = true;
        for (let i = 0; i < n && ok; i++) {
          const mc = machines[i] as Machine;
          const u = st.used[i] as number;
          const r = st.run[i] as number;
          if (on[i]) {
            ok = h < mc.deadline && u < mc.runHours;
            used.push(u + 1);
            run.push(Math.min(r + 1, mc.minBlock));
          } else {
            ok = r === 0 || r >= mc.minBlock; // a started block must be long enough
            used.push(u);
            run.push(0);
          }
          // Prune: remaining hours before the deadline must still be able to finish the job.
          if (ok) ok = (used[i] as number) + Math.max(0, mc.deadline - (h + 1)) >= mc.runHours;
        }
        if (!ok) continue;
        const cost = st.cost + (prices[h] as number) * load;
        const k = key(used, run);
        const old = next.get(k);
        if (!old || cost < old.cost - 1e-9) next.set(k, { cost, prev: st, on, used, run });
      }
    }
    layer = next;
  }

  let best: State | undefined;
  for (const st of layer.values()) {
    const done = machines.every((mc, i) => st.used[i] === mc.runHours && (st.run[i] === 0 || (st.run[i] as number) >= mc.minBlock));
    if (done && (!best || st.cost < best.cost)) best = st;
  }
  if (!best) throw new RangeError("No schedule satisfies the run hours, min blocks, deadlines and site cap together.");

  const rows = machines.map(() => new Array<boolean>(24).fill(false));
  let cur: State | null = best;
  for (let h = 23; h >= 0 && cur; h--, cur = cur.prev) cur.on.forEach((v, i) => { (rows[i] as boolean[])[h] = v; });
  return rows;
}

export function planSite(prices: readonly number[], machines: readonly Machine[], capMw: number): SitePlan {
  if (prices.length !== 24) throw new RangeError("Expected 24 hourly prices.");
  validate(machines, capMw);
  const hours = solve(prices, machines, capMw);
  const baseline = machines.map((mc) => {
    const start = Math.min(mc.baselineStart, mc.deadline - mc.runHours);
    return Array.from({ length: 24 }, (_, h) => h >= start && h < start + mc.runHours);
  });
  const loadByHour = siteLoad(machines, hours);
  const baselineLoadByHour = siteLoad(machines, baseline);
  const cost = siteCost(prices, loadByHour);
  const baselineCost = siteCost(prices, baselineLoadByHour);
  return {
    machines: [...machines],
    hours,
    baseline,
    loadByHour,
    baselineLoadByHour,
    cost,
    baselineCost,
    saving: baselineCost - cost,
    peakMw: Math.max(...loadByHour),
    baselinePeakMw: Math.max(...baselineLoadByHour),
    capMw,
  };
}

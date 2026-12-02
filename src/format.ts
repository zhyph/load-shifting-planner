import { blocksOf } from "./site";

export const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
export const eur = (n: number) => new Intl.NumberFormat("en", { maximumFractionDigits: 0 }).format(Math.round(n));
export const blocksText = (row: boolean[]) =>
  blocksOf(row)
    .map((b) => `${hh(b.start)}-${hh(b.end)}`)
    .join(" and ");

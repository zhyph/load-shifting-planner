import type { Ask } from "./explain";

export type Provider = "gemini" | "openrouter";
export const DEFAULT_MODEL: Record<Provider, string> = {
  gemini: "gemini-3.5-flash-lite",
  openrouter: "google/gemma-4-26b-a4b-it:free",
};

const isRecord = (v: unknown): v is Record<string | number, unknown> => typeof v === "object" && v !== null;
const dig = (v: unknown, ...path: (string | number)[]) => path.reduce<unknown>((acc, k) => (isRecord(acc) ? acc[k] : undefined), v);

/** Bring-your-own-key client. The key lives only in the caller's memory and goes only to the provider. */
export function makeAsk(provider: Provider, model: string, key: string): Ask {
  return async (system, user) => {
    const gemini = provider === "gemini";
    const url = gemini
      ? `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`
      : "https://openrouter.ai/api/v1/chat/completions";
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (gemini) headers["x-goog-api-key"] = key;
    else headers.Authorization = `Bearer ${key}`;
    const body = gemini
      ? {
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: { temperature: 0.2 },
        }
      : {
          model,
          temperature: 0.2,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        };
    const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(25000) });
    if (!res.ok) throw new Error(`${provider} returned HTTP ${res.status}`);
    const json: unknown = await res.json();
    let text: unknown;
    if (gemini) {
      const parts = dig(json, "candidates", 0, "content", "parts");
      text = Array.isArray(parts)
        ? parts.filter((p) => isRecord(p) && p.thought !== true && typeof p.text === "string").map((p) => (p as { text: string }).text).join("")
        : undefined;
    } else {
      text = dig(json, "choices", 0, "message", "content");
    }
    if (typeof text !== "string" || text.trim() === "") throw new Error(`${provider} returned no text`);
    return text.trim();
  };
}

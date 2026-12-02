import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CAP_MW, DEFAULT_MACHINES, PRICES } from "./data";
import { type Ask, explain, facts, templateExplanation, ungrounded } from "./explain";
import { makeAsk } from "./llm";
import { planSite } from "./site";

const plan = planSite(PRICES, DEFAULT_MACHINES, DEFAULT_CAP_MW);

describe("explain", () => {
  it("the built-in text only uses figures that are in the plan", () => {
    expect(ungrounded(templateExplanation(plan), facts(plan))).toEqual([]);
  });

  it("catches a made-up number or time", () => {
    expect(ungrounded("Saving of 999 EUR from 07:00.", facts(plan))).toEqual(["7:00", "999"]);
  });

  it("repairs once, then accepts; falls back to the template after two bad answers", async () => {
    const good = templateExplanation(plan);
    const prompts: string[] = [];
    const repairs: Ask = async (_s, u) => {
      prompts.push(u);
      return prompts.length === 1 ? "You save 999 EUR." : good;
    };
    const fixed = await explain(plan, repairs);
    expect(fixed.source).toBe("llm");
    expect(fixed.attempts).toBe(2);
    expect(prompts[1]).toContain("999");

    const stubborn = await explain(plan, async () => "You save 999 EUR.");
    expect(stubborn.source).toBe("template");
    expect(stubborn.text).toBe(good);
    const broken = await explain(plan, async () => {
      throw new Error("HTTP 429");
    });
    expect(broken.source).toBe("template");
    expect(broken.note).toContain("429");
  });
});

describe("makeAsk", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("builds the request and reads the text for both providers", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const headers = (i: number) => (calls[i]?.init.headers ?? {}) as Record<string, string>;
    const reply = (json: unknown, ok = true, status = 200) =>
      vi.fn(async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        return { ok, status, json: async () => json } as Response;
      });

    vi.stubGlobal("fetch", reply({ candidates: [{ content: { parts: [{ text: "hi " }, { text: "there" }] } }] }));
    expect(await makeAsk("gemini", "m1", "KEY")("sys", "usr")).toBe("hi there");
    expect(calls[0]?.url).toContain("/models/m1:generateContent");
    expect(headers(0)["x-goog-api-key"]).toBe("KEY");

    vi.stubGlobal("fetch", reply({ choices: [{ message: { content: "ok" } }] }));
    expect(await makeAsk("openrouter", "m2", "KEY")("sys", "usr")).toBe("ok");
    expect(headers(1).Authorization).toBe("Bearer KEY");

    vi.stubGlobal("fetch", reply({}, false, 401));
    await expect(makeAsk("gemini", "m1", "KEY")("s", "u")).rejects.toThrow("HTTP 401");
  });
});

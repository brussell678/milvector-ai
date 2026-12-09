import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handoffWaiting, leaveHandoff, takeHandoff } from "@/components/chat/handoff";

// The job handed from the AI Tools page box to a tool (Phase 4).

let store: Map<string, string>;

beforeEach(() => {
  store = new Map();
  vi.stubGlobal("window", {
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("handoff", () => {
  it("is taken once, by the tool it was left for", () => {
    leaveHandoff({ tool: "jd_decoder", link: "https://jobs.example.com/1" });
    expect(handoffWaiting("resume_targeter")).toBe(false);
    expect(takeHandoff("resume_targeter")).toBeNull();
    expect(handoffWaiting("jd_decoder")).toBe(true);
    expect(takeHandoff("jd_decoder")).toMatchObject({ tool: "jd_decoder", link: "https://jobs.example.com/1" });
    expect(takeHandoff("jd_decoder")).toBeNull();
  });

  it("is ignored after a minute, so an old one never fills a later visit", () => {
    vi.useFakeTimers();
    leaveHandoff({ tool: "resume_targeter", posting: "A whole posting" });
    vi.advanceTimersByTime(61_000);
    expect(handoffWaiting("resume_targeter")).toBe(false);
    expect(takeHandoff("resume_targeter")).toBeNull();
  });

  it("ignores one with no job in it", () => {
    leaveHandoff({ tool: "jd_decoder" });
    expect(takeHandoff("jd_decoder")).toBeNull();
  });
});

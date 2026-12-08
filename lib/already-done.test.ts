import { describe, expect, it } from "vitest";
import tasks from "@/data/milvector_transition_tasks.json";
import { ALREADY_DONE, answersFromCompletions, offersAlreadyDone, questionsFor, tasksForAnswers } from "@/lib/already-done";

describe("already done", () => {
  it("maps every answer to plan items that exist, and none twice", () => {
    const ids = new Set(tasks.tasks.map((t) => t.external_id));
    const seen = new Set<string>();
    for (const q of ALREADY_DONE) {
      expect(q.tasks.length, q.id).toBeGreaterThan(0);
      for (const task of q.tasks) {
        expect(ids.has(task), `${q.id}: ${task}`).toBe(true);
        expect(seen.has(task), `${task} is under two answers`).toBe(false);
        seen.add(task);
      }
      expect(q.label, q.id).not.toMatch(/[–—]/);
    }
  });

  it("is skipped for members 3 or more years out", () => {
    expect(offersAlreadyDone("serving")).toBe(false);
    expect(offersAlreadyDone("within_1_year")).toBe(true);
    expect(offersAlreadyDone(null)).toBe(true);
  });

  it("hides retirement-only answers from members separating", () => {
    expect(questionsFor("separate").map((q) => q.id)).not.toContain("sbp");
    expect(questionsFor("retire").map((q) => q.id)).toContain("sbp");
    expect(questionsFor("unsure").map((q) => q.id)).toContain("appendix_j");
  });

  it("checks off a yes and undoes only the items of a no", () => {
    const { check, uncheck } = tasksForAnswers(["skillbridge", "trs"]);
    expect(check.sort()).toEqual(["mv-0001", "mv-0057", "mv-0058", "mv-0059", "mv-0060"]);
    expect(uncheck).toContain("mv-0062");
    expect(uncheck).not.toContain("mv-0001");
  });

  it("reads the answers back from what the checklist checked off", () => {
    expect(answersFromCompletions(new Set(["mv-0034", "mv-0035", "mv-0057"]))).toEqual(["capstone"]);
  });
});

import { describe, expect, it } from "vitest";
import { jobList } from "@/lib/jobs/list";

const J1 = "11111111-1111-4111-8111-111111111111";
const J2 = "22222222-2222-4222-8222-222222222222";
const J3 = "33333333-3333-4333-8333-333333333333";
const C1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const C2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const job = (id: string, lastSeen: string, extra: Partial<{ title: string | null; company: string | null; status: string }> = {}) => ({
  id,
  title: "Program Manager",
  company: "Acme",
  status: "considering",
  last_seen_at: lastSeen,
  ...extra,
});

describe("jobList", () => {
  it("names each job and opens its newest chat", () => {
    const items = jobList(
      [job(J1, "2026-12-01T10:00:00Z")],
      [
        { id: C1, tool: "jd_decoder", job_id: J1, updated_at: "2026-12-02T10:00:00Z" },
        { id: C2, tool: "resume_targeter", job_id: J1, updated_at: "2026-12-03T10:00:00Z" },
      ],
    );
    expect(items).toEqual([{ id: J1, name: "Program Manager at Acme", status: "considering", activeAt: "2026-12-03T10:00:00Z", href: `/app/tools/resume-targeter?c=${C2}` }]);
  });

  it("opens the resume builder on a job with no chat left", () => {
    const [item] = jobList([job(J1, "2026-12-01T10:00:00Z", { title: null, company: null })], []);
    expect(item.href).toBe(`/app/tools/resume-targeter?job=${J1}`);
    expect(item.name).toBe("This job");
    expect(item.activeAt).toBe("2026-12-01T10:00:00Z");
  });

  it("keeps the job's own activity when it is newer than its chat", () => {
    const [item] = jobList([job(J1, "2026-12-05T10:00:00Z", { status: "applied" })], [{ id: C1, tool: "jd_decoder", job_id: J1, updated_at: "2026-12-02T10:00:00Z" }]);
    expect(item.activeAt).toBe("2026-12-05T10:00:00Z");
    expect(item.status).toBe("applied");
  });

  it("puts the newest activity first and closed jobs last", () => {
    const items = jobList(
      [job(J1, "2026-12-01T10:00:00Z"), job(J2, "2026-12-09T10:00:00Z", { status: "closed" }), job(J3, "2026-12-04T10:00:00Z")],
      [{ id: C1, tool: "mos_translator", job_id: J1, updated_at: "2026-12-06T10:00:00Z" }],
    );
    expect(items.map((i) => i.id)).toEqual([J1, J3, J2]);
  });

  it("ignores chats from tools not kept on the account", () => {
    const [item] = jobList([job(J1, "2026-12-01T10:00:00Z")], [{ id: C1, tool: "interview", job_id: J1, updated_at: "2026-12-08T10:00:00Z" }]);
    expect(item.href).toBe(`/app/tools/resume-targeter?job=${J1}`);
  });
});

import { describe, expect, it } from "vitest";
import { memberDisplay } from "@/lib/member-display";

describe("memberDisplay", () => {
  it("leads with rank when both are set", () => {
    expect(memberDisplay({ full_name: "Alex Morgan", rank: "SSgt" }, "a@b.co")).toEqual({ displayName: "SSgt Alex Morgan", initials: "AM" });
  });

  it("uses first and last initials for longer names", () => {
    expect(memberDisplay({ full_name: "  Mary Jo  Smith ", rank: null }, null).initials).toBe("MS");
  });

  it("uses two letters for a one-word name", () => {
    expect(memberDisplay({ full_name: "Cher" }, null)).toEqual({ displayName: "Cher", initials: "CH" });
  });

  it("falls back to the email with no name, even when a rank is set", () => {
    expect(memberDisplay({ full_name: "", rank: "Sgt" }, "devil.dog@example.com")).toEqual({ displayName: "devil.dog@example.com", initials: "D" });
  });

  it("never returns a blank row", () => {
    expect(memberDisplay(null, null)).toEqual({ displayName: "Your profile", initials: "Y" });
  });
});

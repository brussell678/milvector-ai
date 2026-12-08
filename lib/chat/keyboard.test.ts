import { describe, expect, it } from "vitest";
import { keyboardInset } from "./keyboard";

describe("keyboardInset", () => {
  it("is the part of the page under the visible area while typing", () => {
    // Android Chrome: a 844px page, the keyboard takes 360px, nothing scrolled.
    expect(keyboardInset({ innerHeight: 844, visualHeight: 484, visualOffsetTop: 0, typing: true })).toBe(360);
  });

  it("accounts for the visible area being scrolled down (iOS Safari)", () => {
    expect(keyboardInset({ innerHeight: 844, visualHeight: 484, visualOffsetTop: 120, typing: true })).toBe(240);
  });

  it("is zero with no keyboard", () => {
    expect(keyboardInset({ innerHeight: 844, visualHeight: 844, visualOffsetTop: 0, typing: true })).toBe(0);
  });

  it("ignores pinch zoom when nobody is typing", () => {
    expect(keyboardInset({ innerHeight: 844, visualHeight: 400, visualOffsetTop: 100, typing: false })).toBe(0);
  });

  it("never goes below zero, and rounds subpixel sizes", () => {
    expect(keyboardInset({ innerHeight: 844, visualHeight: 860, visualOffsetTop: 0, typing: true })).toBe(0);
    expect(keyboardInset({ innerHeight: 844.4, visualHeight: 484.1, visualOffsetTop: 0, typing: true })).toBe(360);
  });
});

import { describe, it, expect } from "vitest";
import { app03Callback, validApp03LinkInput, APP03_ORIGIN } from "@/lib/app03-link";

describe("APP03 self-link input and fixed callback", () => {
  it("only permits bounded opaque state and a four-character token hint", () => {
    expect(validApp03LinkInput("A".repeat(40), "aB_-" )).toBe(true);
    for (const value of [null, "a", "A".repeat(513), "https://evil.example", "A".repeat(40)+"\n"]) expect(validApp03LinkInput(value, "aB_-" )).toBe(false);
    for (const hint of [null, "abc", "abcde", "a\nbc", "abcd\n"]) expect(validApp03LinkInput("A".repeat(40), hint)).toBe(false);
  });
  it("never lets proof values replace the fixed callback origin/path", () => {
    const url = new URL(app03Callback("https://evil.example/?x=#\n", "?next=https://evil.example"));
    expect(url.origin).toBe(APP03_ORIGIN);
    expect(url.pathname).toBe("/api/integrations/connect/callback");
    expect(url.searchParams.get("payload")).toBe("https://evil.example/?x=#\n");
  });
});

import { describe, expect, it } from "vitest";
import { truncate } from "./truncate";

describe("truncate", () => {
  it("returns short text unchanged (after collapsing whitespace)", () => {
    expect(truncate("hello world", 200)).toBe("hello world");
  });

  it("collapses newlines and repeated whitespace", () => {
    expect(truncate("line one\n\nline two   line three", 200)).toBe(
      "line one line two line three",
    );
  });

  it("truncates long text on a word boundary and adds an ellipsis", () => {
    const text = "one two three four five six seven eight nine ten";
    const result = truncate(text, 20);

    expect(result.endsWith("…")).toBe(true);
    expect(result.length).toBeLessThanOrEqual(21);
    expect(text.startsWith(result.slice(0, -1).trimEnd())).toBe(true);
  });

  it("hard-cuts when there's no word boundary to break on", () => {
    const text = "a".repeat(50);
    const result = truncate(text, 10);

    expect(result).toBe("a".repeat(10) + "…");
  });
});

import { describe, expect, it } from "vitest";
import { extractMemoryHighlights, summarizeMemoryContent } from "./character-memory.ts";

describe("character memory helpers", () => {
  it("extracts durable highlights from markdown memory files", () => {
    const content = [
      "---",
      "title: shared memory",
      "---",
      "# Long-term Memory",
      "- Keep mission summaries short.",
      "- Verify risky writes before handoff.",
      "```md",
      "- ignore fenced content",
      "```",
    ].join("\n");

    expect(extractMemoryHighlights(content, 3)).toEqual([
      "Keep mission summaries short.",
      "Verify risky writes before handoff.",
    ]);
  });

  it("truncates long summaries to the requested budget", () => {
    const summary = summarizeMemoryContent(
      [
        "- The captain owns the shared workspace doctrine and keeps the team aligned.",
        "- The archivist promotes only stable learnings into shared memory.",
        "- The verifier blocks unsafe delivery states before release.",
      ].join("\n"),
      90,
    );

    expect(summary.length).toBeLessThanOrEqual(90);
    expect(summary.endsWith("...")).toBe(true);
  });
});

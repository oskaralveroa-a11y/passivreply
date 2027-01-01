import { describe, expect, it } from "vitest";
import { previewCommentMatch } from "../lib/keywords/preview";
import { matchKeywords } from "../lib/utils/keyword-matcher";
import { resolveMatchMode } from "../lib/send-policy";

describe("campaign keyword preview", () => {
  it("uses the same whole-word rule as production", () => {
    const preview = previewCommentMatch({
      text: "Plan B",
      keywords: ["PLAN"],
      matchMode: "WHOLE_WORD",
    });
    const mode = resolveMatchMode({ matchMode: "WHOLE_WORD", wholeWordMatch: true });
    const production = matchKeywords("Plan B", ["PLAN"], true, mode === "any" ? undefined : mode);
    expect(preview.matched).toBe(production.matched);
    expect(preview.matched).toBe(true);
  });

  it("does not treat Bauplan as a whole-word PLAN hit", () => {
    expect(
      previewCommentMatch({
        text: "Bauplan",
        keywords: ["PLAN"],
        matchMode: "WHOLE_WORD",
      }).matched
    ).toBe(false);
  });

  it("warns by matching substrings only in contains mode", () => {
    expect(
      previewCommentMatch({
        text: "Bauplan",
        keywords: ["PLAN"],
        matchMode: "CONTAINS",
      }).matched
    ).toBe(true);
  });

  it("keeps exact mode stricter than whole word", () => {
    expect(
      previewCommentMatch({
        text: "PLAN bitte",
        keywords: ["PLAN"],
        matchMode: "EXACT",
      }).matched
    ).toBe(false);
    expect(
      previewCommentMatch({
        text: "PLAN",
        keywords: ["PLAN"],
        matchMode: "EXACT",
      }).matched
    ).toBe(true);
  });
});

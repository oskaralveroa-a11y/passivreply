import { describe, expect, it } from "vitest";
import { BUTTON_LABEL_LIMIT, FIELD_SUGGESTIONS } from "../lib/campaigns/field-suggestions";

const BUTTON_FIELDS = ["openingButton", "followButton", "linkButton", "secondButton"] as const;

describe("campaign field suggestions", () => {
  it("gives every sent text several German options without ß or a GitHub ask", () => {
    for (const [field, options] of Object.entries(FIELD_SUGGESTIONS)) {
      expect(options.length, field).toBeGreaterThanOrEqual(4);
      expect(options.length, field).toBeLessThanOrEqual(field === "publicReply" ? 10 : 6);
      const labels = new Set(options.map((option) => option.label));
      expect(labels.size, field).toBe(options.length);
      for (const option of options) {
        expect(option.text, `${field} ${option.label}`).not.toMatch(/ß/);
        expect(option.text.toLowerCase()).not.toContain("github");
        expect(option.label).not.toMatch(/ß/);
      }
    }
  });

  it("keeps button suggestions inside Instagram's label limit", () => {
    for (const field of BUTTON_FIELDS) {
      for (const option of FIELD_SUGGESTIONS[field]) {
        expect(option.text.length, option.text).toBeLessThanOrEqual(BUTTON_LABEL_LIMIT);
      }
    }
  });
});

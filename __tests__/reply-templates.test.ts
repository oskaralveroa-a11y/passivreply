import { describe, expect, it } from "vitest";
import { DEFAULT_REPLY_LINK, REPLY_TEMPLATES, replyTemplate } from "../lib/campaigns/reply-templates";

describe("reply templates", () => {
  it("offers four editable German presets without ß", () => {
    expect(REPLY_TEMPLATES.map((template) => template.label)).toEqual([
      "A «Link»",
      "B «Freebie»",
      "C «Prompt-PDF»",
      "D «Gespräch»",
    ]);
    for (const template of REPLY_TEMPLATES) {
      expect(template.publicReply).not.toMatch(/ß/);
      expect(template.dm).not.toMatch(/ß/);
      expect(template.dm).toContain("{name}");
      expect(template.dm).toContain("{link}");
      expect(template.link).toBe(DEFAULT_REPLY_LINK);
    }
    expect(replyTemplate("A")?.publicReply).toBe("Ist in deinen DMs 📩");
    expect(replyTemplate("B")?.dm).toContain("Online-Einkommen");
    expect(replyTemplate("D")?.dm).toContain("grösstes Hindernis");
    expect(replyTemplate("Z")).toBeNull();
  });
});

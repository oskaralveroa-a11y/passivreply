import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ImpressumPage from "../app/impressum/page";
import PrivacyPage from "../app/privacy/page";
import TermsPage from "../app/terms/page";
import { FOOTER_USE_NOTE, OPERATOR, PRIVATE_USE_NOTICE } from "../lib/legal/operator";

const sources = [
  "app/page.tsx",
  "app/privacy/page.tsx",
  "app/terms/page.tsx",
  "app/impressum/page.tsx",
  "app/data-deletion/page.tsx",
  "components/legal-shell.tsx",
  "components/legal-footer.tsx",
  "lib/legal/operator.ts",
];

describe("legal pages", () => {
  it("uses the supplied operator details and no bracket placeholders", () => {
    expect(OPERATOR).toMatchObject({
      name: "Oskar Alver",
      brand: "passivstrategie",
      street: "Dorfstrasse 16",
      postalCode: "8630",
      city: "Rüti",
      country: "Schweiz",
      email: "oskar.alver.oa@gmail.com",
      responsible: "Oskar Alver",
      instagram: "@passivstrategie",
    });
    expect(PRIVATE_USE_NOTICE).toBe(
      "Privates Projekt – nur für den persönlichen Gebrauch und Testzwecke, keine kommerzielle Nutzung."
    );
    expect(`PassivReply · ${FOOTER_USE_NOTE} · Kontakt: ${OPERATOR.email}`).toBe(
      "PassivReply · Privates Projekt, nur für persönlichen Gebrauch und Tests · Kontakt: oskar.alver.oa@gmail.com"
    );

    const placeholder = /\[(KONTAKT_|BETREIBER|STRASSE|PLZ|ORT|ADRESSE|OEFFENTLICHE)/;
    for (const file of sources) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(placeholder);
      expect(text, file).not.toMatch(/ß/);
    }
  });

  it("renders the imprint, terms and privacy notice with the operator details", () => {
    const impressum = renderToStaticMarkup(ImpressumPage());
    const terms = renderToStaticMarkup(TermsPage());
    const privacy = renderToStaticMarkup(PrivacyPage());
    const footer =
      "PassivReply · Privates Projekt, nur für persönlichen Gebrauch und Tests · Kontakt:";

    for (const html of [impressum, terms, privacy]) {
      expect(html).toContain(footer);
      expect(html).toContain(`mailto:${OPERATOR.email}`);
      expect(html).not.toContain("[KONTAKT_");
      expect(html).not.toContain("ß");
    }
    expect(impressum).toContain(PRIVATE_USE_NOTICE);
    expect(terms).toContain(PRIVATE_USE_NOTICE);
    expect(impressum).toContain("Dorfstrasse 16");
    expect(impressum).toContain("Verantwortlich für den Inhalt");
    expect(privacy).toContain("Dorfstrasse 16");
    expect(privacy).toContain("Frankfurt");
    expect(privacy).toContain("Zürich");
    expect(privacy).toContain("href=\"/data-deletion\"");
  });

  it("puts the private-use notice on the terms and the imprint, and a mailto in the footer", () => {
    expect(readFileSync("app/terms/page.tsx", "utf8")).toContain("PRIVATE_USE_NOTICE");
    expect(readFileSync("app/impressum/page.tsx", "utf8")).toContain("PRIVATE_USE_NOTICE");
    expect(readFileSync("components/legal-footer.tsx", "utf8")).toContain("mailto:");
    expect(readFileSync("app/privacy/page.tsx", "utf8")).toContain("/data-deletion");
    expect(readFileSync("app/data-deletion/page.tsx", "utf8")).toContain("/api/meta/data-deletion");
  });
});

import type { Metadata } from "next";
import LegalShell from "@/components/legal-shell";

export const metadata: Metadata = {
  title: "Impressum — PassivReply",
  description: "Platzhalter für die Betreiberangaben.",
};

export default function ImpressumPage() {
  return (
    <LegalShell
      title="Impressum"
      description="Pflichtangaben hängen von der konkreten Veröffentlichung ab. Die folgenden Felder sind Platzhalter."
      updatedAt="8. Dezember 2026"
    >
      <section>
        <p>[BETREIBER_NAME]</p>
        <p>[STRASSE]</p>
        <p>[PLZ] [ORT]</p>
        <p>Schweiz</p>
        <p>E-Mail [KONTAKT_EMAIL]</p>
        <p className="mt-4">Instagram-Konto, für das die erste Instanz gedacht ist: @passivstrategie.</p>
      </section>
    </LegalShell>
  );
}

import type { Metadata } from "next";
import LegalShell from "@/components/legal-shell";

export const metadata: Metadata = {
  title: "Nutzungsbedingungen — PassivReply",
  description: "Entwurf der Nutzungsbedingungen für PassivReply.",
};

export default function TermsPage() {
  return (
    <LegalShell
      title="Nutzungsbedingungen"
      description="Entwurf. Der Betreiber [BETREIBER_NAME], Schweiz, ersetzt die Platzhalter, bevor die Instanz öffentlich genutzt wird."
      updatedAt="8. Dezember 2026"
    >
      <section>
        <h2 className="text-2xl font-semibold">Software</h2>
        <p className="mt-3">
          PassivReply ist selbst betriebene Software. Sie sendet Instagram-Nachrichten nur über die offizielle API und nur für Konten, die der Workspace verbunden hat. Meta-Regeln, Fenster und Limiten gelten zusätzlich. Es gibt keine Zusage über Zustellung, Reichweite oder Einkommen.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Konten</h2>
        <p className="mt-3">
          Die Registrierung ist auf eingeladene Personen beschränkt, bis der Betreiber sie öffnet. Wer einlädt, bleibt für die Inhalte der Kampagnen verantwortlich, einschliesslich Affiliate-Hinweisen, wenn ein Angebot verlinkt wird.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Untersagt</h2>
        <p className="mt-3">
          Massen-Nachrichten an Follower, Umgehung von Opt-out, irreführende Texte, Scraping und jede Nutzung ausserhalb der Meta-Plattformbedingungen.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Haftung</h2>
        <p className="mt-3">
          Die Software wird ohne Zusicherung bereitgestellt, siehe MIT-Lizenz der Ursprungsautoren. Der Betreiber haftet im Rahmen des zwingenden Schweizer Rechts. Hosting-Kosten und Meta-Sperren trägt der Betreiber der Instanz.
        </p>
      </section>
    </LegalShell>
  );
}

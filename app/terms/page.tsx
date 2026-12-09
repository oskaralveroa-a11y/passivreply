import type { Metadata } from "next";
import LegalShell from "@/components/legal-shell";
import { OPERATOR, PRIVATE_USE_NOTICE } from "@/lib/legal/operator";

export const metadata: Metadata = {
  title: "Nutzungsbedingungen — PassivReply",
  description: "Nutzungsbedingungen der privaten PassivReply-Instanz. Nur persönlicher Gebrauch und Tests.",
};

export default function TermsPage() {
  return (
    <LegalShell
      title="Nutzungsbedingungen"
      description={`Diese Bedingungen gelten für die private Instanz von ${OPERATOR.name}, ${OPERATOR.city}. Sie begründen kein öffentliches Angebot und keinen Vertrag.`}
      notice={PRIVATE_USE_NOTICE}
      updatedAt="9. Dezember 2026"
    >
      <section>
        <h2 className="text-2xl font-semibold">Privater Gebrauch</h2>
        <p className="mt-3">
          PassivReply dient nur dem persönlichen Gebrauch und Testzwecken. Eine kommerzielle Nutzung, ein öffentliches Angebot und ein kostenpflichtiger Dienst sind nicht vorgesehen. Es kommt kein Vertrag zustande. Wer die Instanz öffnet oder sich anmeldet, akzeptiert diese Beschränkung.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Zugang nur auf Einladung</h2>
        <p className="mt-3">
          Neue Konten brauchen eine Einladung, solange die Einladungspflicht eingeschaltet ist. Sie ist standardmässig an. {OPERATOR.name} kann eine Einladung verweigern und einen bestehenden Zugang jederzeit beenden, ohne Angabe von Gründen und ohne Frist. Ein Anspruch auf Zugang oder auf weiteren Betrieb besteht nicht.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Instagram und Meta</h2>
        <p className="mt-3">
          Wer eine Kampagne einrichtet, hält die Regeln von Instagram und Meta ein. Nachrichten laufen nur über die offizielle Schnittstelle, im aktuellen Betrieb über Zernio, und nur für Konten, die der Workspace ausdrücklich verknüpft hat. Untersagt sind Massen-Nachrichten an Follower, das Umgehen einer Abmeldung, irreführende Texte, Scraping und jede Nutzung ausserhalb der Plattformbedingungen.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Keine Gewähr</h2>
        <p className="mt-3">
          Die Software wird ohne Zusicherung bereitgestellt, siehe MIT-Lizenz der Ursprungsautoren. Es gibt keine Garantie für Verfügbarkeit, Zustellung, Reichweite oder ein bestimmtes Ergebnis. {OPERATOR.name} haftet nur, soweit das zwingende Schweizer Recht das verlangt. Hosting und Sperren durch Instagram oder Meta trägt der Betreiber dieser Instanz.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Recht und Gerichtsstand</h2>
        <p className="mt-3">
          Es gilt schweizerisches Recht. Gerichtsstand ist der Sitz des Betreibers in {OPERATOR.city}, Kanton Zürich, soweit kein zwingender Gerichtsstand entgegensteht.
        </p>
      </section>
    </LegalShell>
  );
}

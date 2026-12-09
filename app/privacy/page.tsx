import type { Metadata } from "next";
import Link from "next/link";
import LegalShell from "@/components/legal-shell";
import { OPERATOR } from "@/lib/legal/operator";

export const metadata: Metadata = {
  title: "Datenschutz — PassivReply",
  description: "Datenschutzerklärung der privaten PassivReply-Instanz, Schweizer DSG und DSGVO für Personen in der EU.",
};

export default function PrivacyPage() {
  return (
    <LegalShell
      title="Datenschutz"
      description="Diese Erklärung beschreibt, welche Personendaten diese private Instanz tatsächlich bearbeitet. Sie ist die Auskunft des Betreibers, keine Rechtsberatung."
      updatedAt="9. Dezember 2026"
    >
      <section>
        <h2 className="text-2xl font-semibold">Verantwortlicher</h2>
        <p className="mt-3">
          {OPERATOR.name}, {OPERATOR.brand}, {OPERATOR.street}, {OPERATOR.postalCode} {OPERATOR.city}, {OPERATOR.country}. E-Mail{" "}
          <a className="text-[#D4AF37] underline-offset-2 hover:underline" href={`mailto:${OPERATOR.email}`}>
            {OPERATOR.email}
          </a>
          . Verantwortlich für den Inhalt: {OPERATOR.responsible}.
        </p>
        <p className="mt-3">
          PassivReply ist ein privates Werkzeug für den persönlichen Gebrauch und für Tests. Es ist kein kommerzielles Angebot.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Welche Daten</h2>
        <p className="mt-3">Anmeldung mit Google, Bereiche openid, email und profile:</p>
        <ul className="mt-3 list-disc space-y-2 pl-6">
          <li>Name, E-Mail-Adresse und Profilbild.</li>
          <li>Technische Kontodaten der Anmeldung, darunter die Google-Kontonummer und eine Sitzung. Sitzungen laufen nach 14 Tagen ab.</li>
          <li>Workspace, Mitgliedschaft und Rolle.</li>
        </ul>
        <p className="mt-3">
          Personen, die auf Beiträge von {OPERATOR.instagram} kommentieren oder dem Konto schreiben:
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-6">
          <li>Instagram-scoped Nutzer-ID und, soweit mitgeliefert, der Anzeigename.</li>
          <li>Kommentartext oder Nachrichtentext, Kommentar- oder Nachrichten-ID und der Zeitpunkt.</li>
          <li>Ob eine Antwort gesendet, simuliert, übersprungen oder fehlgeschlagen ist, samt kurzer Fehlermeldung ohne Zugangs-Token.</li>
        </ul>
        <p className="mt-3">Kampagnen speichern die vom Betreiber geschriebenen Texte, Schlüsselwörter und Zieladressen.</p>
        <p className="mt-3">Getrackte Links, wenn eine Kampagne einen Link über diese Website führt:</p>
        <ul className="mt-3 list-disc space-y-2 pl-6">
          <li>Zeitpunkt des Klicks, gehashte IP-Adresse und, wenn der Link eine Empfängermarke trägt, ein Hash dieser Empfänger-ID.</li>
          <li>User-Agent und Referrer, soweit der Browser sie sendet. Die Zieladresse enthält keine zusätzlichen Personenparameter aus PassivReply.</li>
        </ul>
        <p className="mt-3">
          Technische Protokolle: Webhook-Rohdaten, Audit-Einträge zu Aktionen in der Instanz, betriebliche Ereignisse und die Seitenaufrufe, die Vercel Web Analytics für diese Website zählt.
        </p>
        <p className="mt-3">
          Im aktuellen Betrieb läuft Instagram über Zernio. PassivReply speichert dann kein Instagram-Zugangs-Token. Der im Code vorhandene direkte Meta-Weg würde ein verschlüsseltes Token speichern, wenn er eingeschaltet wird. Ein E-Mail-Login über Resend oder einen eigenen SMTP-Server ist im Code vorhanden und in diesem Betrieb nicht die Anmeldung.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Zwecke</h2>
        <p className="mt-3">
          Anmeldung und Zuordnung zum Workspace. Erkennen eines passenden Kommentars oder einer passenden Nachricht an {OPERATOR.instagram} und Versand oder Simulation einer Antwort. Nachweis, ob eine Nachricht gesendet wurde. Zählen von Link-Klicks. Abwehr von Missbrauch und Umsetzen einer Abmeldung. Kein Verkauf der Daten, kein Newsletter und keine Werbung durch PassivReply.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Rechtsgrundlagen</h2>
        <p className="mt-3">
          Nach dem Schweizer Datenschutzgesetz werden die Daten nach Treu und Glauben, verhältnismässig und zweckgebunden bearbeitet. Es werden keine besonders schützenswerten Personendaten absichtlich erhoben.
        </p>
        <p className="mt-3">
          Soweit Personen in der EU oder im EWR betroffen sind, gilt zusätzlich die DSGVO. Die Google-Anmeldung startet die Person selbst (Art. 6 Abs. 1 lit. a). Kommentare, Nachrichten, Zustellnachweise, Link-Klicks und technische Protokolle stützen sich auf das berechtigte Interesse, das eigene Instagram-Konto zu betreiben und auf eigene Beiträge zu antworten (Art. 6 Abs. 1 lit. f). Dagegen kann Widerspruch eingelegt werden.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Empfänger</h2>
        <p className="mt-3">Daten gehen an die Stellen, die der Betrieb braucht:</p>
        <ul className="mt-3 list-disc space-y-2 pl-6">
          <li>Vercel, Hosting und Funktionen in Frankfurt, einschliesslich Web Analytics und technischer Laufzeitprotokolle.</li>
          <li>Supabase, Postgres-Datenbank in Zürich.</li>
          <li>Redis Cloud, Warteschlange und Begrenzungszähler, wenn dieser Weg benutzt wird. Im aktuellen Zernio-Betrieb verarbeitet die Funktion den Kommentar selbst.</li>
          <li>Google, für die Anmeldung.</li>
          <li>Zernio, als Anbieter der Instagram-Schnittstelle. Kommentare, Direktnachrichten und die Kontoverbindung laufen durch Zernio.</li>
          <li>Meta und Instagram, weil die Beiträge, Kommentare und Nachrichten dort stehen. Der direkte Meta-Weg und der Datenlösch-Callback bleiben im Code.</li>
        </ul>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Bekanntgabe ins Ausland</h2>
        <p className="mt-3">
          Die Datenbank steht in Zürich. Die Funktionen laufen in Frankfurt. Google, Zernio, Meta und der Hosting-Anbieter Vercel sind nicht auf die Schweiz beschränkt und können Daten in der EU und in den USA bearbeiten. Die Bekanntgabe erfolgt nur, weil diese Dienste den Betrieb tragen. Die Verträge dieser Anbieter regeln den Schutz. PassivReply verkauft die Daten nicht weiter.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Aufbewahrung</h2>
        <p className="mt-3">
          Die Anwendung löscht Kommentare, Kontakte, Klicks, Webhook-Rohdaten und Audit-Einträge nicht nach einer festen Frist. Sie bleiben, bis eine Löschung verlangt wird oder der Workspace beziehungsweise das Konto entfernt wird. Sitzungen enden nach 14 Tagen. Offene Einladungen laufen nach ihrer Frist ab. Kopien können in Backups von Supabase bestehen bleiben. Die Anwendung legt diese Backup-Frist nicht fest.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Rechte</h2>
        <p className="mt-3">
          Auskunft, Berichtigung, Löschung, Herausgabe und Widerspruch nach dem anwendbaren Recht. Anfragen an{" "}
          <a className="text-[#D4AF37] underline-offset-2 hover:underline" href={`mailto:${OPERATOR.email}`}>
            {OPERATOR.email}
          </a>
          . Der Weg ist auf der Seite{" "}
          <Link className="text-[#D4AF37] underline-offset-2 hover:underline" href="/data-deletion">
            Datenlöschung
          </Link>{" "}
          beschrieben, einschliesslich des Meta Data Deletion Callback.
        </p>
        <p className="mt-3">
          Eine Abmeldung im Kommentar oder in der Nachricht mit dem ganzen Wort STOP, STOPP, ABMELDEN oder UNSUBSCRIBE setzt die Person auf Opt-out. Danach geht keine weitere private Antwort an sie.
        </p>
      </section>
    </LegalShell>
  );
}

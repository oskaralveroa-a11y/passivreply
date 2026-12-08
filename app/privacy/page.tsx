import type { Metadata } from "next";
import LegalShell from "@/components/legal-shell";

export const metadata: Metadata = {
  title: "Datenschutz — PassivReply",
  description: "Entwurf der Datenschutzerklärung für PassivReply, Schweizer DSG.",
};

export default function PrivacyPage() {
  return (
    <LegalShell
      title="Datenschutz"
      description="Entwurf für den Betrieb durch [BETREIBER_NAME], [ADRESSE], Schweiz. Kontakt: [KONTAKT_EMAIL]. Gilt für die selbst gehostete Instanz, nicht als Muster für fremde Marken."
      updatedAt="8. Dezember 2026"
    >
      <section>
        <h2 className="text-2xl font-semibold">Verantwortliche Stelle</h2>
        <p className="mt-3">
          [BETREIBER_NAME], [STRASSE], [PLZ] [ORT], Schweiz. E-Mail [KONTAKT_EMAIL]. Diese Angaben sind Platzhalter und vor der Veröffentlichung zu ersetzen.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Welche Daten</h2>
        <p className="mt-3">
          Konto: Name, E-Mail und Profilbild aus Google (openid, email, profile) oder aus dem optionalen E-Mail-Login. Workspace, Mitgliedschaften, Rollen. Instagram über die eigene Meta-App: professionelle Konto-ID, Benutzername, verschlüsseltes Zugangs-Token, Ablauf. Instagram über Zernio: Zernio-Konto-ID, Benutzername und Profilbild, ohne Zugangs-Token in PassivReply. Kampagnen, Schlüsselwörter, Nachrichtentexte. Kommentare, die eine Regel prüfen: Kommentar-ID, Text, Instagram-ID und Anzeigename der Person, Zeitpunkt. Zustellstatus, technische Fehler ohne Token. Optional Klicks auf selbst gehostete HTTPS-Weiterleitungen, ohne personenbezogene Parameter in der Zieladresse.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Zwecke</h2>
        <p className="mt-3">
          Anmeldung, Zuordnung zum Workspace, Versand einer privaten Antwort auf einen passenden Kommentar, Nachweis der Zustellung, Missbrauchsabwehr, Opt-out. Keine automatische Anmeldung für einen Newsletter. Eine externe Seite mit eigenem Formular holt eine eigene Einwilligung ein.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Dienstleister</h2>
        <p className="mt-3">
          Vorgesehen, sobald der Betreiber sie einsetzt: Vercel (Web, API, OAuth, Webhooks), Supabase (PostgreSQL), Redis (Warteschlange), ein eigener Worker auf einer VM, Google (Login). Instagram läuft entweder über eine eigene Meta-App oder über Zernio. Ist Zernio eingeschaltet, fliessen Kommentare, Direktnachrichten und die Kontoverbindung durch Zernio als Auftragsbearbeiter. PassivReply speichert in diesem Modus kein Instagram-Token. Meta bleibt verfügbar, wenn der Schalter auf meta steht. Optional Resend oder ein eigener SMTP-Server für den E-Mail-Login. Auftragsbearbeitung und Übermittlung ins Ausland sind vor dem Produktivbetrieb zu prüfen, auch mit Blick auf das Schweizer DSG und, soweit anwendbar, die DSGVO.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Aufbewahrung</h2>
        <p className="mt-3">
          Vorschlag, der Betreiber entscheidet: rohe Webhook-Ereignisse 30 Tage, technische Logs 30 Tage, Kontakte solange die Kampagne sie braucht oder bis Opt-out und Löschung. Backups können länger bestehen, bis die Aufbewahrungsfrist des Backups abläuft.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Rechte</h2>
        <p className="mt-3">
          Auskunft, Berichtigung, Löschung, Herausgabe und Widerspruch nach dem anwendbaren Recht. Anfragen an [KONTAKT_EMAIL]. Die Seite Datenlöschung beschreibt den Weg, auch den Meta Data Deletion Callback. Abmeldung im Kommentar mit STOP, STOPP, ABMELDEN oder UNSUBSCRIBE.
        </p>
      </section>
    </LegalShell>
  );
}

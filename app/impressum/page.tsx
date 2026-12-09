import type { Metadata } from "next";
import LegalShell from "@/components/legal-shell";
import { OPERATOR, PRIVATE_USE_NOTICE } from "@/lib/legal/operator";

export const metadata: Metadata = {
  title: "Impressum — PassivReply",
  description: "Betreiberangaben für die private PassivReply-Instanz von Oskar Alver, Rüti.",
};

export default function ImpressumPage() {
  return (
    <LegalShell
      title="Impressum"
      description="Angaben zum Betreiber dieser Website, im Stil der Identifikationsangaben nach Art. 3 Abs. 1 Bst. s UWG. PassivReply ist kein elektronischer Geschäftsverkehr und kein öffentliches Angebot."
      notice={PRIVATE_USE_NOTICE}
      updatedAt="9. Dezember 2026"
    >
      <section>
        <h2 className="text-2xl font-semibold">Betreiber</h2>
        <p className="mt-3">
          {OPERATOR.name}
          <br />
          {OPERATOR.brand}
          <br />
          {OPERATOR.street}
          <br />
          {OPERATOR.postalCode} {OPERATOR.city}
          <br />
          {OPERATOR.country}
        </p>
        <p className="mt-3">
          E-Mail{" "}
          <a className="text-[#D4AF37] underline-offset-2 hover:underline" href={`mailto:${OPERATOR.email}`}>
            {OPERATOR.email}
          </a>
        </p>
        <p className="mt-3">Verantwortlich für den Inhalt: {OPERATOR.responsible}</p>
        <p className="mt-3">Instagram-Konto dieser Instanz: {OPERATOR.instagram}</p>
        <p className="mt-3">
          Es gibt kein öffentliches Angebot, keinen Vertrag und keinen kostenpflichtigen Dienst. Es ist kein Handelsregistereintrag und keine Mehrwertsteuernummer vorhanden.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Haftung für Inhalte</h2>
        <p className="mt-3">
          {OPERATOR.name} ist für die eigenen Inhalte dieser Website verantwortlich. Eine Pflicht, übermittelte oder gespeicherte fremde Informationen dauernd zu überwachen, besteht nicht. Offensichtlich rechtswidrige eigene Inhalte werden entfernt, sobald sie bekannt werden.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Haftung für Links</h2>
        <p className="mt-3">
          Diese Website verweist auf externe Angebote, unter anderem Instagram, Meta, Google, Zernio, Vercel und Supabase. Für deren Inhalte sind die jeweiligen Betreiber verantwortlich. Zum Zeitpunkt der Verlinkung waren keine Rechtsverstösse erkennbar. Ein Hinweis auf einen rechtswidrigen Link genügt, damit der Link geprüft und bei Bedarf entfernt wird.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Urheberrecht</h2>
        <p className="mt-3">
          Texte und Gestaltung dieser Instanz stammen von {OPERATOR.name}, soweit nichts anderes genannt ist. Die Software ist ein Fork von OpenReply und steht unter der MIT-Lizenz. Copyright 2026 Anish Raj und Diwen Huang. Vervielfältigung braucht die Zustimmung der jeweiligen Rechteinhaber, ausser das Gesetz oder die MIT-Lizenz erlaubt sie.
        </p>
      </section>
    </LegalShell>
  );
}

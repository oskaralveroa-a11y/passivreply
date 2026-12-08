import Link from "next/link";
import type { Metadata } from "next";
import { isGoogleAuthConfigured, signIn } from "@/lib/auth";

export const metadata: Metadata = {
  title: "PassivReply — Kommentare zu Direktnachrichten",
  description:
    "Selbst gehostete Instagram-Automatisierung für @passivstrategie. Keyword-Kommentar wird zur privaten Antwort über die offizielle Meta-API.",
};

const features = [
  {
    title: "Keyword zu Direktnachricht",
    body: "Exakt, ganzes Wort oder enthält. START trifft start und START!, nicht Neustart.",
  },
  {
    title: "Offizielles Instagram",
    body: "Nur die Meta-API für Business- und Creator-Konten. Kein Passwort, kein Scraping, kein Browser-Bot.",
  },
  {
    title: "Dein Server, deine Daten",
    body: "Web und Webhooks getrennt vom Worker. Tokens verschlüsselt, Einladung statt offener Registrierung.",
  },
];

const steps = [
  {
    n: "01",
    title: "Anmelden",
    body: "Mit Google, nur openid, email und profile. Danach einen Workspace anlegen.",
  },
  {
    n: "02",
    title: "Instagram verbinden",
    body: "Business- oder Creator-Konto über Instagram Login. Berechtigungen siehst du vor dem Aktivieren.",
  },
  {
    n: "03",
    title: "Kampagne prüfen",
    body: "Keyword und Text als Entwurf, Testmodus ohne Versand, danach bewusst aktivieren.",
  },
];

const faqs = [
  {
    q: "Ist das ein gehosteter Dienst?",
    a: "Nein. PassivReply läuft auf deiner eigenen Infrastruktur. Diese Seite beschreibt die Software, sie versendet keine Nachrichten für fremde Konten.",
  },
  {
    q: "Was kostet der Betrieb?",
    a: "Die Software selbst hat keine Sitzplatzgebühr. Hosting, Datenbank, Redis, der Worker und Meta haben eigene Kontingente. Ein Gratis-Kontingent ist kein Versprechen für dauerhaft kostenlosen oder unbegrenzten Betrieb. Details stehen in der Kostenübersicht im Repository.",
  },
  {
    q: "Werden Kommentare automatisch beantwortet?",
    a: "Nur wenn eine Kampagne aktiv ist, das Keyword passt, die Person nicht abgemeldet ist und Instagram den Versand noch erlaubt. Pro Kommentar höchstens eine private Antwort.",
  },
];

export default async function HomePage() {
  const googleReady = isGoogleAuthConfigured();

  async function googleSignIn() {
    "use server";
    await signIn("google", { redirectTo: "/onboarding" });
  }

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-white">
      <a href="#inhalt" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:bg-[#D4AF37] focus:px-3 focus:py-2 focus:text-[#1A1A1A]">
        Zum Inhalt
      </a>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="text-xl font-semibold tracking-tight">
          Passiv<span className="text-[#D4AF37]">Reply</span>
        </Link>
        <nav aria-label="Hauptnavigation" className="flex items-center gap-4 text-sm md:gap-8 md:text-base">
          <a href="#funktionen" className="hover:text-[#D4AF37]">Funktionen</a>
          <a href="#ablauf" className="hidden hover:text-[#D4AF37] sm:inline">So funktioniert es</a>
          <a href="#faq" className="hover:text-[#D4AF37]">FAQ</a>
          <Link href="/login" className="hover:text-[#D4AF37]">Login</Link>
        </nav>
      </header>

      <main id="inhalt">
        <section className="mx-auto max-w-6xl px-6 pb-20 pt-10 md:pt-20">
          <p className="text-sm uppercase tracking-[0.2em] text-[#D4AF37]">Für @passivstrategie</p>
          <h1 className="mt-4 max-w-4xl text-5xl font-semibold leading-[1.05] md:text-7xl">
            Deine Kommentare. Deine Leads. Deine Automatisierung.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-zinc-200 md:text-2xl">
            Jemand kommentiert ein Schlüsselwort unter deinem Beitrag. PassivReply prüft die Regel und sendet eine private Antwort über die offizielle Instagram-API.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            {googleReady ? (
              <form action={googleSignIn}>
                <button
                  type="submit"
                  className="bg-[#D4AF37] px-6 py-3 text-lg font-semibold text-[#1A1A1A] hover:bg-[#e3c45a]"
                >
                  Mit Google anmelden
                </button>
              </form>
            ) : (
              <Link
                href="/login"
                className="bg-[#D4AF37] px-6 py-3 text-lg font-semibold text-[#1A1A1A] hover:bg-[#e3c45a]"
              >
                Mit Google anmelden
              </Link>
            )}
            <Link href="/login" className="border border-white/30 px-6 py-3 text-lg hover:border-[#D4AF37]">
              E-Mail-Link (optional)
            </Link>
          </div>
          {!googleReady && (
            <p className="mt-4 max-w-xl text-sm text-zinc-300">
              Google-Login ist in dieser Umgebung noch nicht konfiguriert. Die Schaltfläche führt zur Anmeldung, sobald AUTH_GOOGLE_ID und AUTH_GOOGLE_SECRET gesetzt sind.
            </p>
          )}
        </section>

        <section id="funktionen" className="border-t border-white/10">
          <div className="mx-auto grid max-w-6xl gap-6 px-6 py-16 md:grid-cols-3">
            {features.map((feature) => (
              <article key={feature.title} className="border border-white/15 p-6">
                <h2 className="text-2xl font-semibold text-[#D4AF37]">{feature.title}</h2>
                <p className="mt-3 text-lg leading-relaxed text-zinc-100">{feature.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="ablauf" className="border-t border-white/10">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 className="text-4xl font-semibold">So funktioniert es</h2>
            <ol className="mt-8 grid gap-6 md:grid-cols-3">
              {steps.map((step) => (
                <li key={step.n} className="border border-white/15 p-6">
                  <p className="text-[#D4AF37]">{step.n}</p>
                  <h3 className="mt-2 text-2xl font-semibold">{step.title}</h3>
                  <p className="mt-3 text-lg text-zinc-100">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="faq" className="border-t border-white/10">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 className="text-4xl font-semibold">FAQ</h2>
            <div className="mt-8 space-y-6">
              {faqs.map((item) => (
                <details key={item.q} className="border border-white/15 p-5">
                  <summary className="cursor-pointer text-xl font-semibold">{item.q}</summary>
                  <p className="mt-3 text-lg text-zinc-100">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-10 text-sm text-zinc-200 md:flex-row md:justify-between">
          <p>PassivReply. Kontakt: [KONTAKT_EMAIL]</p>
          <nav aria-label="Rechtliches" className="flex flex-wrap gap-4">
            <Link href="/privacy">Datenschutz</Link>
            <Link href="/terms">Nutzungsbedingungen</Link>
            <Link href="/impressum">Impressum</Link>
            <Link href="/data-deletion">Datenlöschung</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

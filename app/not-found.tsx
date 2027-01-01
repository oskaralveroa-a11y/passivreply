import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#1A1A1A] px-6 text-center text-white">
      <p className="text-sm uppercase tracking-[0.2em] text-[#D4AF37]">PassivReply</p>
      <h1 className="mt-4 text-3xl font-semibold">Seite nicht gefunden</h1>
      <p className="mt-3 max-w-md text-zinc-300">
        Diese Adresse gibt es nicht. Zurück zur Startseite oder zur Übersicht nach der Anmeldung.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="bg-[#D4AF37] px-4 py-2 text-sm font-semibold text-[#1A1A1A]">
          Zur Startseite
        </Link>
        <Link href="/dashboard" className="border border-white/30 px-4 py-2 text-sm">
          Zur Übersicht
        </Link>
      </div>
    </div>
  );
}

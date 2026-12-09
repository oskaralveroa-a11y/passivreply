import Link from "next/link";
import { FOOTER_USE_NOTE, OPERATOR } from "@/lib/legal/operator";

export default function LegalFooter({ width = "max-w-6xl" }: { width?: string }) {
  return (
    <footer className="border-t border-white/10">
      <div
        className={`mx-auto flex ${width} flex-col gap-4 px-6 py-10 text-sm text-zinc-200 md:flex-row md:justify-between`}
      >
        <p>
          PassivReply · {FOOTER_USE_NOTE} · Kontakt:{" "}
          <a className="text-[#D4AF37] underline-offset-2 hover:underline" href={`mailto:${OPERATOR.email}`}>
            {OPERATOR.email}
          </a>
        </p>
        <nav aria-label="Rechtliches" className="flex flex-wrap gap-4">
          <Link href="/privacy">Datenschutz</Link>
          <Link href="/terms">Nutzungsbedingungen</Link>
          <Link href="/impressum">Impressum</Link>
          <Link href="/data-deletion">Datenlöschung</Link>
        </nav>
      </div>
    </footer>
  );
}

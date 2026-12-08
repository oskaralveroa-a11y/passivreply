import Link from "next/link";
import type { ReactNode } from "react";

export default function LegalShell({
  title,
  description,
  updatedAt,
  children,
}: {
  title: string;
  description: string;
  updatedAt: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#1A1A1A] text-white">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-6 py-6">
        <Link href="/" className="text-xl font-semibold">
          Passiv<span className="text-[#D4AF37]">Reply</span>
        </Link>
        <Link href="/login" className="text-sm">Login</Link>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-6 pb-16">
        <p className="text-sm text-[#D4AF37]">Entwurf, Stand {updatedAt}. Keine Rechtsberatung und keine Garantie der Rechtskonformität.</p>
        <h1 className="text-4xl font-semibold">{title}</h1>
        <p className="text-lg text-zinc-200">{description}</p>
        <div className="space-y-8 text-lg leading-relaxed text-zinc-100">{children}</div>
      </main>
    </div>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import LegalFooter from "@/components/legal-footer";

export default function LegalShell({
  title,
  description,
  updatedAt,
  notice,
  children,
}: {
  title: string;
  description: string;
  updatedAt: string;
  notice?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#1A1A1A] text-white">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-6 py-6">
        <Link href="/" className="text-xl font-semibold">
          Passiv<span className="text-[#D4AF37]">Reply</span>
        </Link>
        <Link href="/login" className="text-sm">
          Login
        </Link>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-6 pb-16">
        <p className="text-sm text-zinc-400">Stand {updatedAt}</p>
        {notice ? (
          <p className="border border-[#D4AF37] px-4 py-3 text-sm text-[#D4AF37]">{notice}</p>
        ) : null}
        <h1 className="text-4xl font-semibold">{title}</h1>
        <p className="text-lg text-zinc-200">{description}</p>
        <div className="space-y-8 text-lg leading-relaxed text-zinc-100">{children}</div>
      </main>
      <LegalFooter width="max-w-3xl" />
    </div>
  );
}

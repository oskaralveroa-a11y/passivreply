import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db/client";
import { ensureWorkspaceForUser } from "@/lib/workspace";

export default async function OnboardingPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const workspace = await ensureWorkspaceForUser(userId, session.user?.email);
  const [accounts, campaigns] = await Promise.all([
    prisma.instagramAccount.count({ where: { workspaceId: workspace.id } }),
    prisma.automation.findMany({
      where: { workspaceId: workspace.id },
      select: { isActive: true, testMode: true },
    }),
  ]);
  const active = campaigns.filter((campaign) => campaign.isActive).length;

  const steps = [
    { done: true, title: "Mit Google oder E-Mail angemeldet", href: "/login" },
    { done: true, title: "Workspace vorhanden", href: "/settings" },
    { done: accounts > 0, title: "Instagram verbinden", href: "/settings" },
    { done: accounts > 0, title: "Berechtigungen prüfen (Status in den Einstellungen)", href: "/settings" },
    { done: campaigns.length > 0, title: "Beitrag, Schlüsselwort und Nachricht festlegen", href: "/campaigns/new" },
    { done: campaigns.some((campaign) => campaign.testMode), title: "Testmodus ohne echten Versand", href: "/campaigns" },
    { done: active > 0, title: "Kampagne aktivieren", href: "/campaigns" },
  ];
  const done = steps.filter((step) => step.done).length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <p className="text-sm text-[#D4AF37]">Einrichtung</p>
      <h1 className="text-4xl font-semibold">Dein Konto ist bereit für den ersten Entwurf</h1>
      <p className="text-lg text-muted">
        Fortschritt {done} von {steps.length}. Nichts davon sendet eine Nachricht, solange die Kampagne im Testmodus oder als Entwurf bleibt.
      </p>
      <ol className="space-y-3">
        {steps.map((step, index) => (
          <li key={step.title} className="flex items-center justify-between gap-4 border border-border p-4">
            <span>
              <span className="mr-3 text-[#D4AF37]">{String(index + 1).padStart(2, "0")}</span>
              {step.title}
            </span>
            <Link href={step.href} className="text-sm underline">
              {step.done ? "Erledigt" : "Öffnen"}
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}

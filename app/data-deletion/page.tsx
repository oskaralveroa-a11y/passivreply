import type { Metadata } from "next";

export const dynamic = "force-dynamic";
import LegalShell from "@/components/legal-shell";
import { prisma } from "@/lib/db/client";

export const metadata: Metadata = {
  title: "Datenlöschung — PassivReply",
  description: "Status einer Meta-Datenlöschung und wie eine Löschung angefragt wird.",
};

export default async function DataDeletionPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code } = await searchParams;
  const request = code
    ? await prisma.dataDeletionRequest.findUnique({
        where: { confirmationCode: code },
      })
    : null;

  return (
    <LegalShell
      title="Datenlöschung"
      description="Für Personen, die ihre Daten löschen lassen wollen, und für den Meta Data Deletion Callback."
      updatedAt="8. Dezember 2026"
    >
      <section>
        <h2 className="text-2xl font-semibold">Anfrage</h2>
        <p className="mt-3">
          Schreib an [KONTAKT_EMAIL] von der Adresse, mit der du dich angemeldet hast. Nenne den Workspace und den Instagram-Benutzernamen. Der Betreiber löscht Konto, Kampagnen, Kontakte, Ereignisse und wartende Aufträge und berücksichtigt die Backup-Frist.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Meta-Callback</h2>
        <p className="mt-3">
          Die Callback-URL dieser Instanz ist [OEFFENTLICHE_HTTPS_URL]/api/meta/data-deletion. Meta sendet ein signiertes signed_request. Die Antwort enthält eine URL auf diese Seite und einen Bestätigungscode. Stimmt die Instagram-ID mit einem verbundenen Konto überein, werden dieses Konto und die dazugehörigen Kampagnen gelöscht.
        </p>
      </section>
      {code && (
        <section>
          <h2 className="text-2xl font-semibold">Status {code}</h2>
          <p className="mt-3">
            {request
              ? `${request.status}. ${request.detail ?? ""}`
              : "Zu diesem Code liegt kein Löschauftrag vor."}
          </p>
        </section>
      )}
    </LegalShell>
  );
}

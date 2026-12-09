import type { Metadata } from "next";
import LegalShell from "@/components/legal-shell";
import { prisma } from "@/lib/db/client";
import { OPERATOR } from "@/lib/legal/operator";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Datenlöschung — PassivReply",
  description: "So verlangst du die Löschung deiner Daten bei PassivReply, per E-Mail oder über den Meta-Callback.",
};

function statusLabel(status: string) {
  if (status === "COMPLETED") return "Erledigt";
  if (status === "RECEIVED") return "Eingegangen";
  return status;
}

function detailLabel(detail: string | null) {
  if (!detail) return null;
  if (detail.startsWith("Connected Instagram account")) {
    return "Das verbundene Instagram-Konto wurde gelöscht. Damit entfallen über die Datenbank auch seine Kampagnen, Zustellprotokolle und Link-Klicks, dazu die Kontakte mit derselben Instagram-ID in diesen Workspaces.";
  }
  if (detail.startsWith("No matching Instagram account")) {
    return "Zu dieser Instagram-ID war kein verbundenes Konto gespeichert. Es gab darüber hinaus nichts zu löschen.";
  }
  return detail;
}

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
      description="Für Personen, die ihre Daten löschen lassen wollen, und für den Status eines Meta Data Deletion Callback."
      updatedAt="9. Dezember 2026"
    >
      <section>
        <h2 className="text-2xl font-semibold">Anfrage per E-Mail</h2>
        <p className="mt-3">
          Schreib an{" "}
          <a className="text-[#D4AF37] underline-offset-2 hover:underline" href={`mailto:${OPERATOR.email}`}>
            {OPERATOR.email}
          </a>{" "}
          von der Adresse, mit der du dich angemeldet hast, oder nenne die Instagram-ID beziehungsweise den Benutzernamen, den die Löschung betreffen soll. Eine vollständige Anfrage wird in der Regel innert 30 Tagen erledigt.
        </p>
        <p className="mt-3">
          Gelöscht wird, was zu der genannten Person gespeichert ist: Name, E-Mail, Profilbild und Sitzung, soweit ein Login besteht; Kampagnen, verknüpfte Instagram-Konten, Kontakte, Kommentar- und Nachrichtentexte, Zustellprotokolle, Link-Klicks, Webhook-Rohdaten und Audit-Einträge des betroffenen Workspaces. Wartende Aufträge in der Warteschlange werden verworfen, soweit sie noch vorhanden sind. Backups beim Datenbank-Anbieter kann diese Anwendung nicht selbst leeren. Sie fallen weg, wenn die Aufbewahrung des Anbieters abläuft.
        </p>
      </section>
      <section>
        <h2 className="text-2xl font-semibold">Meta Data Deletion Callback</h2>
        <p className="mt-3">
          Meta kann eine Löschung an den Pfad <span className="text-[#D4AF37]">/api/meta/data-deletion</span> dieser Website senden. Der Aufruf enthält ein signiertes signed_request. Die Antwort enthält eine Adresse auf diese Seite und einen Bestätigungscode. Mit dem Code, als Parameter code, zeigt diese Seite den Status.
        </p>
        <p className="mt-3">
          Stimmt die Instagram-ID mit einem verbundenen Konto überein, löscht der Callback dieses Konto in derselben Anfrage. Über die Datenbank entfallen dabei seine Kampagnen, Zustellprotokolle und Link-Klicks. Kontakte mit derselben Instagram-ID in diesen Workspaces werden ebenfalls gelöscht. Der Login bei PassivReply, Webhook-Rohdaten und Audit-Einträge bleiben dabei stehen. Dafür genügt die E-Mail oben. Liegt kein passendes Konto vor, wird nur der Löschauftrag mit dem Hinweis gespeichert, dass nichts weiter zu löschen war.
        </p>
      </section>
      {code && (
        <section>
          <h2 className="text-2xl font-semibold">Status {code}</h2>
          <p className="mt-3">
            {request
              ? `${statusLabel(request.status)}. ${detailLabel(request.detail) ?? ""}`.trim()
              : "Zu diesem Code liegt kein Löschauftrag vor."}
          </p>
        </section>
      )}
    </LegalShell>
  );
}

import Link from "next/link";
import { prisma } from "@/lib/db/client";
import { getCurrentWorkspaceId } from "@/lib/auth";

export default async function ContactsPage() {
  const workspaceId = await getCurrentWorkspaceId();
  const contacts = workspaceId
    ? await prisma.contact.findMany({
        where: { workspaceId },
        orderBy: { lastSeenAt: "desc" },
        take: 200,
      })
    : [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[#D4AF37]">Kontakte</p>
          <h1 className="text-4xl font-semibold">Nur was die Kampagne braucht</h1>
        </div>
        <Link href="/api/contacts/export" className="border border-border px-4 py-2 text-sm">
          CSV exportieren
        </Link>
      </div>
      <p className="max-w-2xl text-muted">
        Gespeichert werden die Instagram-ID, ein Anzeigename falls vorhanden, Opt-out und Zeitpunkte. Keine Newsletter-Anmeldung.
      </p>
      {contacts.length === 0 ? (
        <p className="border border-border p-6">Noch keine Kontakte. Sie entstehen, wenn ein Kommentar einer Kampagne zugeordnet wird.</p>
      ) : (
        <div className="overflow-x-auto border border-border">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="p-3">Name</th>
                <th className="p-3">Instagram-ID</th>
                <th className="p-3">Opt-out</th>
                <th className="p-3">Zuletzt</th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((contact) => (
                <tr key={contact.id} className="border-b border-border">
                  <td className="p-3">{contact.displayName ?? "—"}</td>
                  <td className="p-3 font-mono text-xs">{contact.instagramUserId}</td>
                  <td className="p-3">{contact.optedOutAt ? "Ja" : "Nein"}</td>
                  <td className="p-3">{contact.lastSeenAt.toISOString().slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

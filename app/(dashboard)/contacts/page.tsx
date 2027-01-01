import Link from "next/link";
import { getCurrentWorkspaceId } from "@/lib/auth";
import { listContactsWithActivity } from "@/lib/contacts/sync";

export default async function ContactsPage() {
  const workspaceId = await getCurrentWorkspaceId();
  const contacts = workspaceId ? await listContactsWithActivity(workspaceId) : [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[#D4AF37]">Kontakte</p>
          <h1 className="text-3xl font-semibold sm:text-4xl">Nur was die Kampagne braucht</h1>
          <p className="mt-2 text-sm text-muted">{contacts.length} Kontakte</p>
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
        <>
        <div className="space-y-3 md:hidden">
          {contacts.map((contact) => (
            <article key={contact.id} className="space-y-1 border border-border p-4 text-sm">
              <p className="font-medium">{contact.displayName ?? "—"}</p>
              <p className="break-all font-mono text-xs text-muted">{contact.instagramUserId}</p>
              <p>Kampagne: {contact.campaign ?? "—"}</p>
              <p>Tag: {contact.tag ?? "—"}</p>
              <p>Opt-out: {contact.optedOutAt ? "Ja" : "Nein"}</p>
              <p>
                Letzte Aktivität:{" "}
                {contact.lastSeenAt.toLocaleString("de-CH", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </article>
          ))}
        </div>
        <div className="hidden overflow-x-auto border border-border md:block">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="p-3">Name</th>
                <th className="p-3">Instagram-ID</th>
                <th className="p-3">Kampagne</th>
                <th className="p-3">Tag</th>
                <th className="p-3">Opt-out</th>
                <th className="p-3">Letzte Aktivität</th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((contact) => (
                <tr key={contact.id} className="border-b border-border">
                  <td className="p-3">{contact.displayName ?? "—"}</td>
                  <td className="p-3 font-mono text-xs">{contact.instagramUserId}</td>
                  <td className="p-3">{contact.campaign ?? "—"}</td>
                  <td className="p-3">{contact.tag ?? "—"}</td>
                  <td className="p-3">{contact.optedOutAt ? "Ja" : "Nein"}</td>
                  <td className="p-3 whitespace-nowrap">
                    {contact.lastSeenAt.toLocaleString("de-CH", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </div>
  );
}

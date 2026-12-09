import Link from "next/link";
import { requirePlatformAdmin } from "@/lib/admin/access";
import { loadUsageOverview } from "@/lib/admin/usage-overview";

export const dynamic = "force-dynamic";

function formatWhen(value: Date | null) {
  if (!value) return "—";
  return value.toLocaleString("de-CH", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const PERIODS = [
  { id: "alle", label: "Gesamte Zeit" },
  { id: "7", label: "7 Tage" },
  { id: "30", label: "30 Tage" },
] as const;

export default async function AdminUsagePage({
  searchParams,
}: {
  searchParams: Promise<{ zeit?: string }>;
}) {
  const access = await requirePlatformAdmin();
  if (!access.ok) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        <h1 className="text-3xl font-semibold text-white">Nutzung</h1>
        <p className="text-sm text-white/80">
          Dieser Bereich ist nur für die Plattform-Administration.
        </p>
      </div>
    );
  }

  const params = await searchParams;
  const data = await loadUsageOverview(params.zeit);
  const active = data.period === "7" || data.period === "30" ? data.period : "alle";

  return (
    <div className="space-y-8 text-white">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold">Nutzung</h1>
        <p className="text-sm text-[#D4AF37]">Wer sich angemeldet hat und wie die Workspaces die App brauchen.</p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Anmeldungen", data.totalLogins],
          ["Neu, 7 Tage", data.logins7],
          ["Neu, 30 Tage", data.logins30],
          ["Offene Einladungen", data.openInvites],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-lg border border-[#D4AF37] bg-[#1A1A1A] p-4">
            <p className="text-xs uppercase tracking-wide text-[#D4AF37]">{label}</p>
            <p className="mt-2 text-3xl font-semibold">{value}</p>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Personen</h2>
        </div>
        <div className="overflow-x-auto rounded-lg border border-[#D4AF37]">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs uppercase text-[#D4AF37]">
              <tr>
                <th className="px-3 py-3">Name</th>
                <th className="px-3 py-3">E-Mail</th>
                <th className="px-3 py-3">Registriert</th>
                <th className="px-3 py-3">Letzte Aktivität</th>
                <th className="px-3 py-3">Rolle</th>
                <th className="px-3 py-3">Workspaces</th>
              </tr>
            </thead>
            <tbody>
              {data.users.length === 0 ? (
                <tr>
                  <td className="px-3 py-6 text-white/70" colSpan={6}>Noch keine Anmeldungen.</td>
                </tr>
              ) : (
                data.users.map((user) => (
                  <tr key={user.id} className="border-t border-white/10">
                    <td className="px-3 py-3">{user.name || "—"}</td>
                    <td className="px-3 py-3">{user.email || "—"}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{formatWhen(user.createdAt)}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{formatWhen(user.lastActivity)}</td>
                    <td className="px-3 py-3">{user.role}</td>
                    <td className="px-3 py-3">
                      {user.workspaces.length === 0
                        ? "—"
                        : user.workspaces.map((workspace) => `${workspace.name} (${workspace.role})`).join(", ")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-semibold">Workspaces</h2>
          <div className="flex gap-2">
            {PERIODS.map((period) => (
              <Link
                key={period.id}
                href={period.id === "alle" ? "/admin/usage" : `/admin/usage?zeit=${period.id}`}
                className={`rounded border px-3 py-2 text-sm ${
                  active === period.id
                    ? "border-[#D4AF37] bg-[#D4AF37] font-semibold text-[#1A1A1A]"
                    : "border-[#D4AF37] text-[#D4AF37]"
                }`}
              >
                {period.label}
              </Link>
            ))}
          </div>
        </div>
        <p className="text-xs text-white/70">
          Kommentare, simulierte Antworten, gesendete DMs, Kontakte und Klicks folgen dem Zeitraum. Kampagnen sind der aktuelle Stand.
        </p>
        <div className="overflow-x-auto rounded-lg border border-[#D4AF37]">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="text-xs uppercase text-[#D4AF37]">
              <tr>
                <th className="px-3 py-3">Workspace</th>
                <th className="px-3 py-3">Instagram</th>
                <th className="px-3 py-3">Kampagnen</th>
                <th className="px-3 py-3">Kommentare</th>
                <th className="px-3 py-3">Simuliert</th>
                <th className="px-3 py-3">Gesendet</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Kontakte</th>
                <th className="px-3 py-3">Klicks</th>
                <th className="px-3 py-3">Letzte Kampagne</th>
              </tr>
            </thead>
            <tbody>
              {data.workspaces.length === 0 ? (
                <tr>
                  <td className="px-3 py-6 text-white/70" colSpan={10}>Noch keine Workspaces.</td>
                </tr>
              ) : (
                data.workspaces.map((workspace) => (
                  <tr key={workspace.id} className="border-t border-white/10 align-top">
                    <td className="px-3 py-3">{workspace.name}</td>
                    <td className="px-3 py-3">
                      {workspace.instagram.length === 0
                        ? "—"
                        : workspace.instagram.map((name) => `@${name}`).join(", ")}
                    </td>
                    <td className="px-3 py-3">
                      {workspace.campaigns.active} aktiv / {workspace.campaigns.total}
                    </td>
                    <td className="px-3 py-3">{workspace.matches}</td>
                    <td className="px-3 py-3 font-semibold text-[#D4AF37]">{workspace.simulated} simuliert</td>
                    <td className="px-3 py-3">{workspace.sent}</td>
                    <td className="px-3 py-3">{workspace.breakdown.join(", ") || "—"}</td>
                    <td className="px-3 py-3">{workspace.contacts}</td>
                    <td className="px-3 py-3">{workspace.clicks}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{formatWhen(workspace.lastCampaignAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

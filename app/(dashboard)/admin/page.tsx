import { prisma } from "@/lib/db/client";
import { getCurrentUserId } from "@/lib/auth";
import { revalidatePath } from "next/cache";

async function loadAdmin() {
  const userId = await getCurrentUserId();
  if (!userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { platformRole: true, email: true },
  });
  if (user?.platformRole !== "PLATFORM_ADMIN") return { forbidden: true as const };
  const [kill, invites, audits] = await Promise.all([
    prisma.killSwitch.findUnique({ where: { id: "global" } }),
    prisma.platformInvite.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  return { forbidden: false as const, email: user.email, kill, invites, audits };
}

export default async function AdminPage() {
  const data = await loadAdmin();
  if (!data || data.forbidden) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        <h1 className="text-4xl font-semibold">Administration</h1>
        <p>Dieser Bereich ist nur für die Plattform-Administration. Die Rolle wird serverseitig vergeben, nicht über den Browser.</p>
      </div>
    );
  }

  async function toggleKill(formData: FormData) {
    "use server";
    const userId = await getCurrentUserId();
    if (!userId) return;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { platformRole: true },
    });
    if (user?.platformRole !== "PLATFORM_ADMIN") return;
    const sendingDisabled = formData.get("sendingDisabled") === "true";
    const reason = String(formData.get("reason") ?? "");
    await prisma.killSwitch.upsert({
      where: { id: "global" },
      create: { id: "global", sendingDisabled, reason, updatedByUserId: userId },
      update: { sendingDisabled, reason, updatedByUserId: userId },
    });
    await prisma.auditLog.create({
      data: {
        actorUserId: userId,
        action: sendingDisabled ? "kill_switch.on" : "kill_switch.off",
        targetType: "kill_switch",
        targetId: "global",
      },
    });
    revalidatePath("/admin");
  }

  async function invite(formData: FormData) {
    "use server";
    const userId = await getCurrentUserId();
    if (!userId) return;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { platformRole: true },
    });
    if (user?.platformRole !== "PLATFORM_ADMIN") return;
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    if (!email.includes("@")) return;
    await prisma.platformInvite.create({
      data: {
        email,
        token: crypto.randomUUID(),
        expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        invitedByUserId: userId,
      },
    });
    revalidatePath("/admin");
  }

  const sending = data.kill?.sendingDisabled ?? false;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <p className="text-sm text-[#D4AF37]">Plattform</p>
        <h1 className="text-4xl font-semibold">Administration</h1>
        <p className="mt-2 text-muted">Angemeldet als {data.email}. Nachrichtentexte fremder Workspaces werden hier nicht angezeigt.</p>
      </div>

      <section className="border border-border p-5">
        <h2 className="text-2xl font-semibold">Globaler Not-Aus</h2>
        <p className="mt-2 text-muted">
          Status: {sending ? "Versand gestoppt" : "Versand erlaubt"}. Der Worker sendet keine privaten Antworten, solange der Schalter aktiv ist.
        </p>
        <form action={toggleKill} className="mt-4 space-y-3">
          <input type="hidden" name="sendingDisabled" value={sending ? "false" : "true"} />
          <label className="block text-sm">
            Grund (optional)
            <input name="reason" className="mt-1 w-full border border-border bg-transparent px-3 py-2" maxLength={500} />
          </label>
          <button type="submit" className="bg-[#D4AF37] px-4 py-2 font-semibold text-[#1A1A1A]">
            {sending ? "Versand wieder erlauben" : "Versand stoppen"}
          </button>
        </form>
      </section>

      <section className="border border-border p-5">
        <h2 className="text-2xl font-semibold">Einladung</h2>
        <p className="mt-2 text-muted">Neue Konten sind nur mit Einladung oder als PLATFORM_OWNER_EMAIL möglich.</p>
        <form action={invite} className="mt-4 flex flex-wrap gap-3">
          <label className="sr-only" htmlFor="invite-email">E-Mail</label>
          <input id="invite-email" name="email" type="email" required className="border border-border bg-transparent px-3 py-2" placeholder="person@example.com" />
          <button type="submit" className="border border-border px-4 py-2">Einladen</button>
        </form>
        <ul className="mt-4 space-y-2 text-sm">
          {data.invites.length === 0 && <li>Keine Einladungen.</li>}
          {data.invites.map((invite) => (
            <li key={invite.id}>
              {invite.email} — {invite.acceptedAt ? "angenommen" : invite.revokedAt ? "widerrufen" : "offen"}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-2xl font-semibold">Audit</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {data.audits.length === 0 && <li>Noch keine Einträge.</li>}
          {data.audits.map((entry) => (
            <li key={entry.id}>
              {entry.createdAt.toISOString()} — {entry.action}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

import { requirePlatformAdmin } from "@/lib/admin/access";
import { AdminUsers } from "@/components/admin-users";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const access = await requirePlatformAdmin();
  if (!access.ok) {
    return (
      <div className="mx-auto max-w-2xl space-y-3 text-white">
        <h1 className="text-3xl font-semibold">Benutzer</h1>
        <p className="text-sm text-white/80">Dieser Bereich ist nur für die Plattform-Administration.</p>
      </div>
    );
  }
  return <AdminUsers actorId={access.userId} />;
}

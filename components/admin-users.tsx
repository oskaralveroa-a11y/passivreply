"use client";

import { useEffect, useState } from "react";

type Account = { username: string; provider: string; zernioAccountId: string | null };
type Membership = {
  role: "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";
  workspace: {
    id: string;
    name: string;
    simulationMode: boolean;
    instagramAccounts: Account[];
  };
};
type ListedUser = {
  id: string;
  name: string | null;
  email: string | null;
  disabled: boolean;
  platformRole: string;
  createdAt: string;
  workspaceMembers: Membership[];
};

const ROLES = ["OWNER", "ADMIN", "MEMBER", "VIEWER"] as const;

export function AdminUsers({ actorId }: { actorId: string }) {
  const [users, setUsers] = useState<ListedUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ListedUser | null>(null);

  async function load() {
    const response = await fetch("/api/admin/users", { cache: "no-store" });
    const payload = await response.json();
    if (!payload.success) {
      setError("Benutzer konnten nicht geladen werden.");
      return;
    }
    setUsers(payload.data);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/users", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload) => {
        if (!active) return;
        if (!payload.success) setError("Benutzer konnten nicht geladen werden.");
        else setUsers(payload.data);
      })
      .catch(() => {
        if (active) setError("Benutzer konnten nicht geladen werden.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-6 text-white">
      <div>
        <h1 className="text-3xl font-semibold">Benutzer</h1>
        <p className="mt-2 text-sm text-white/70">
          Nur die Plattform-Administration. Löschen entfernt allein besessene Workspaces. Geteilte Workspaces verlieren nur die Mitgliedschaft.
        </p>
      </div>
      {error && <p className="text-sm text-[#dc2626]">{error}</p>}
      <div className="space-y-4">
        {(users ?? []).map((user) => (
          <article key={user.id} className="rounded border border-white/15 bg-[#1A1A1A] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{user.name || "Ohne Name"}</p>
                <p className="text-sm text-[#D4AF37]">{user.email}</p>
                <p className="mt-1 text-xs text-white/60">
                  {new Date(user.createdAt).toLocaleString("de-CH")}
                  {user.disabled ? " · Gesperrt" : ""}
                  {user.platformRole === "PLATFORM_ADMIN" ? " · Plattform-Admin" : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditing(editing === user.id ? null : user.id)} className="border border-[#D4AF37] px-3 py-2 text-sm text-[#D4AF37]">
                  Bearbeiten
                </button>
                <button
                  type="button"
                  disabled={user.id === actorId}
                  onClick={() => setDeleting(user)}
                  className="border border-[#dc2626] px-3 py-2 text-sm text-[#dc2626] disabled:opacity-40"
                >
                  Löschen
                </button>
              </div>
            </div>
            <ul className="mt-3 space-y-1 text-sm text-white/80">
              {user.workspaceMembers.length === 0 && <li>Kein Workspace</li>}
              {user.workspaceMembers.map((membership) => (
                <li key={membership.workspace.id}>
                  {membership.workspace.name} · {membership.role} · {membership.workspace.simulationMode ? "Simulation" : "Echter Versand"}
                  {membership.workspace.instagramAccounts.length > 0 &&
                    ` · ${membership.workspace.instagramAccounts.map((account) => `@${account.username}${account.provider === "ZERNIO" ? " (Zernio)" : ""}`).join(", ")}`}
                </li>
              ))}
            </ul>
            {editing === user.id && (
              <EditForm
                user={user}
                onSaved={() => {
                  setEditing(null);
                  void load();
                }}
                onError={setError}
              />
            )}
          </article>
        ))}
      </div>
      {deleting && (
        <DeleteDialog
          user={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

function EditForm({
  user,
  onSaved,
  onError,
}: {
  user: ListedUser;
  onSaved: () => void;
  onError: (message: string) => void;
}) {
  const [name, setName] = useState(user.name ?? "");
  const [email, setEmail] = useState(user.email ?? "");
  const [disabled, setDisabled] = useState(user.disabled);
  const [roles, setRoles] = useState(user.workspaceMembers.map((item) => ({ workspaceId: item.workspace.id, role: item.role, name: item.workspace.name, owner: item.role === "OWNER" })));
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const response = await fetch(`/api/admin/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim() || null,
        email,
        disabled,
        memberships: roles.map((item) => ({ workspaceId: item.workspaceId, role: item.role })),
      }),
    });
    const payload = await response.json();
    setBusy(false);
    if (!payload.success) onError(payload.error ?? "Speichern fehlgeschlagen.");
    else onSaved();
  }

  return (
    <form onSubmit={save} className="mt-4 space-y-3 border-t border-white/10 pt-4">
      <label className="block text-sm">
        Name
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} className="mt-1 w-full rounded border border-white/20 bg-transparent px-3 py-2" />
      </label>
      <label className="block text-sm">
        E-Mail
        <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded border border-white/20 bg-transparent px-3 py-2" />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={disabled} onChange={(event) => setDisabled(event.target.checked)} />
        Gesperrt (Anmeldung blockiert)
      </label>
      {roles.map((item) => (
        <label key={item.workspaceId} className="block text-sm">
          Rolle in {item.name}
          <select
            value={item.role}
            onChange={(event) =>
              setRoles((current) =>
                current.map((row) => (row.workspaceId === item.workspaceId ? { ...row, role: event.target.value as Membership["role"] } : row))
              )
            }
            className="mt-1 w-full rounded border border-white/20 bg-[#1A1A1A] px-3 py-2"
          >
            {ROLES.map((role) => (
              <option key={role} value={role}>{role}</option>
            ))}
          </select>
        </label>
      ))}
      <button type="submit" disabled={busy} className="bg-[#D4AF37] px-4 py-2 text-sm font-semibold text-[#1A1A1A] disabled:opacity-60">
        Speichern
      </button>
    </form>
  );
}

function DeleteDialog({
  user,
  onClose,
  onDeleted,
}: {
  user: ListedUser;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [orphans, setOrphans] = useState<{ id: string; kind: string; detail: string }[]>([]);
  const matches = (user.email ?? "").trim().toLowerCase() === typed.trim().toLowerCase();

  async function remove(force: boolean) {
    setBusy(true);
    const response = await fetch(`/api/admin/users/${user.id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmEmail: typed, force }),
    });
    const payload = await response.json();
    setBusy(false);
    if (response.status === 409 && payload.orphans) {
      setOrphans(payload.orphans);
      setWarning(payload.error);
      return;
    }
    if (!payload.success) {
      setWarning(payload.error ?? "Löschen fehlgeschlagen.");
      return;
    }
    onDeleted();
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 px-4">
      <div role="dialog" aria-modal="true" aria-labelledby="delete-user-title" className="w-full max-w-md space-y-4 rounded border border-[#D4AF37] bg-[#1A1A1A] p-5 text-white">
        <h2 id="delete-user-title" className="text-base font-semibold">Benutzer löschen</h2>
        <p className="text-sm">Tippe die E-Mail {user.email}, um das Konto zu löschen.</p>
        <input value={typed} onChange={(event) => setTyped(event.target.value)} className="w-full rounded border border-white/20 bg-transparent px-3 py-2 text-sm" aria-label="E-Mail zur Bestätigung" />
        {warning && (
          <div className="space-y-2 text-sm text-[#D4AF37]">
            <p>{warning}</p>
            {orphans.map((item) => (
              <p key={`${item.kind}-${item.id}`}>Verwaist: {item.kind} {item.id}. {item.detail}</p>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!matches || busy} onClick={() => void remove(false)} className="bg-[#dc2626] px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">
            Löschen
          </button>
          {warning && (
            <button type="button" disabled={!matches || busy} onClick={() => void remove(true)} className="border border-[#D4AF37] px-3 py-2 text-sm text-[#D4AF37] disabled:opacity-40">
              trotzdem löschen
            </button>
          )}
          <button type="button" onClick={onClose} className="border border-white/30 px-3 py-2 text-sm">Abbrechen</button>
        </div>
      </div>
    </div>
  );
}

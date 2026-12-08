"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export interface WorkspaceOption {
  id: string;
  name: string;
  role: string;
}

export default function WorkspaceSwitcher({
  workspaces,
  activeWorkspaceId,
  canCreate,
}: {
  workspaces: WorkspaceOption[];
  activeWorkspaceId: string;
  canCreate: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function switchTo(workspaceId: string) {
    if (workspaceId === activeWorkspaceId) return;
    setBusy(true);
    setError(null);
    const response = await fetch("/api/workspace/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId }),
    });
    if (!response.ok) {
      setError("Wechsel nicht möglich.");
      setBusy(false);
      return;
    }
    router.refresh();
    setBusy(false);
  }

  async function createWorkspace(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const response = await fetch("/api/workspace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!response.ok) {
      setError("Workspace konnte nicht angelegt werden.");
      setBusy(false);
      return;
    }
    setName("");
    router.refresh();
    setBusy(false);
  }

  return (
    <div className="mb-4 space-y-2">
      <label htmlFor="workspace-switch" className="block text-xs text-muted">
        Workspace
      </label>
      <select
        id="workspace-switch"
        value={activeWorkspaceId}
        disabled={busy || workspaces.length < 2}
        onChange={(event) => void switchTo(event.target.value)}
        className="w-full rounded border border-border bg-background px-2 py-2 text-sm text-foreground"
      >
        {workspaces.map((workspace) => (
          <option key={workspace.id} value={workspace.id}>
            {workspace.name}
          </option>
        ))}
      </select>
      {canCreate && (
        <form onSubmit={createWorkspace} className="space-y-2">
          <label htmlFor="new-workspace" className="sr-only">
            Weiteren Workspace anlegen
          </label>
          <input
            id="new-workspace"
            value={name}
            maxLength={80}
            required
            placeholder="Neuer Workspace"
            onChange={(event) => setName(event.target.value)}
            className="w-full rounded border border-border bg-background px-2 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-[#D4AF37] px-2 py-2 text-sm font-semibold text-[#1A1A1A] disabled:opacity-60"
          >
            Anlegen
          </button>
        </form>
      )}
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";

type ListedAccount = {
  id: string;
  username: string;
  name: string | null;
  profilePictureUrl: string | null;
  linked: boolean;
};

export function ZernioPlatformConnect({ canManage }: { canManage: boolean }) {
  const [accounts, setAccounts] = useState<ListedAccount[] | null>(null);
  const [webhookUrl, setWebhookUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/zernio/platform", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload) => {
        if (!payload.success || payload.data?.mode !== "zernio") return;
        setAccounts(payload.data.accounts ?? []);
        setWebhookUrl(payload.data.webhookUrl ?? null);
        setError(payload.data.error ?? null);
      })
      .catch(() => setError("Konten konnten nicht geladen werden."));
  }, []);

  if (accounts === null) {
    return error ? <p className="text-sm text-error">{error}</p> : null;
  }

  async function unlink(accountId: string, username: string) {
    if (!window.confirm(`Verknüpfung mit @${username} lösen? Das Konto verschwindet aus Kampagnen. Gespeicherte Kampagnen bleiben.`)) {
      return;
    }
    setBusy(accountId);
    setError(null);
    const response = await fetch("/api/zernio/platform", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountId }),
    });
    const payload = await response.json();
    if (!payload.success) setError("Verknüpfung konnte nicht gelöst werden.");
    else window.location.reload();
    setBusy(null);
  }

  async function link(accountId: string) {
    setBusy(accountId);
    setError(null);
    const response = await fetch("/api/zernio/platform", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountId }),
    });
    const payload = await response.json();
    if (!payload.success) setError("Konto konnte nicht verknüpft werden.");
    else window.location.reload();
    setBusy(null);
  }

  return (
    <section className="panel rounded p-4 sm:p-6 space-y-4">
      <h2 className="text-base font-semibold">Instagram verbinden</h2>
      <p className="text-sm text-muted">
        Die Konten kommen aus Zernio. PassivReply speichert die Konto-ID, den Namen und das Profilbild. Kein Instagram-Token.
      </p>
      {webhookUrl && (
        <p className="text-sm break-all">
          Webhook in Zernio: <span className="text-[#D4AF37]">{webhookUrl}</span>
        </p>
      )}
      {error && <p className="text-sm text-error">{error}</p>}
      {accounts.length === 0 && <p className="text-sm text-muted">Kein Instagram-Konto in Zernio gefunden.</p>}
      <ul className="space-y-3">
        {accounts.map((account) => (
          <li key={account.id} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-3 text-sm">
              {account.profilePictureUrl ? (
                // Zernio CDN hosts these pictures. next/image would need a remote pattern.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={account.profilePictureUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
              ) : null}
              @{account.username}
            </span>
            {account.linked && canManage ? (
              <button
                type="button"
                disabled={busy === account.id}
                onClick={() => void unlink(account.id, account.username)}
                className="border border-[#D4AF37] px-3 py-2 text-sm text-[#D4AF37] disabled:opacity-60"
              >
                Verknüpfung lösen
              </button>
            ) : account.linked ? (
              <span className="text-xs text-muted">Verknüpft</span>
            ) : canManage ? (
              <button
                type="button"
                disabled={busy === account.id}
                onClick={() => void link(account.id)}
                className="bg-[#D4AF37] px-3 py-2 text-sm font-semibold text-[#1A1A1A] disabled:opacity-60"
              >
                Verknüpfen
              </button>
            ) : (
              <span className="text-xs text-muted">Nur Inhaber oder Admin</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

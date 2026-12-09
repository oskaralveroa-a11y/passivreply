"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function SimulationControls() {
  const router = useRouter();
  const [on, setOn] = useState(true);
  const [lockedByEnv, setLockedByEnv] = useState(false);
  const [canManage, setCanManage] = useState(false);
  const [ready, setReady] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [username, setUsername] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/workspace/simulation", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload) => {
        if (!payload.success) return;
        setOn(Boolean(payload.data.enabled));
        setLockedByEnv(Boolean(payload.data.lockedByEnv));
        setCanManage(Boolean(payload.data.canManage));
        setReady(true);
      })
      .catch(() => setError("Simulationsmodus konnte nicht geladen werden."));
  }, []);

  async function save(enabledNext: boolean) {
    setBusy(true);
    setError(null);
    const response = await fetch("/api/workspace/simulation", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: enabledNext }),
    });
    const payload = await response.json();
    if (!payload.success) setError("Schalter konnte nicht gespeichert werden.");
    else {
      setOn(payload.data.enabled);
      setConfirmOff(false);
      router.refresh();
    }
    setBusy(false);
  }

  async function runTest(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    const response = await fetch("/api/workspace/simulation/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, username }),
    });
    const payload = await response.json();
    if (!payload.success) setError("Simulation fehlgeschlagen.");
    else if (payload.data.matched === false) setResult("Keine Kampagne passt auf diesen Kommentar.");
    else {
      setResult(
        `Kampagne «${payload.data.automationName}». Direktnachricht: ${payload.data.dmText}` +
          (payload.data.publicReply ? ` Öffentliche Antwort: ${payload.data.publicReply}` : "")
      );
    }
    setBusy(false);
  }

  if (!ready && !error) return null;

  return (
    <section className="panel rounded p-4 sm:p-6 space-y-4">
      <h2 className="text-base font-semibold">Simulationsmodus</h2>
      <p className={`text-sm font-medium ${on ? "text-[#D4AF37]" : "text-white"}`}>
        {on
          ? "Simulation aktiv – es werden keine echten Nachrichten gesendet"
          : "Echter Versand aktiv"}
      </p>
      <p className="text-sm text-muted">
        Jeder Workspace entscheidet das selbst. Solange die Simulation an ist, geht keine Nachricht an Instagram.
      </p>
      {lockedByEnv && (
        <p className="text-sm">
          Der globale Not-Aus sperrt den Versand zusätzlich. Der Schalter allein gibt ihn nicht frei.
        </p>
      )}
      {canManage ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => (on ? setConfirmOff(true) : void save(true))}
          className="bg-[#D4AF37] px-4 py-2 text-sm font-semibold text-[#1A1A1A] disabled:opacity-60"
        >
          {on ? "Echten Versand einschalten" : "Simulation einschalten"}
        </button>
      ) : (
        <p className="text-sm text-muted">
          Nur Inhaber und Admins können den Schalter ändern.{" "}
          {on
            ? "Simulation aktiv – es werden keine echten Nachrichten gesendet"
            : "Echter Versand aktiv"}
          .
        </p>
      )}
      {confirmOff && (
        <div className="space-y-3 rounded border border-[#D4AF37] bg-[#1A1A1A] p-4 text-white">
          <p className="text-sm">
            Simulation ausschalten und echten Versand aktivieren? Danach können echte Nachrichten gesendet werden
            {lockedByEnv ? ", sobald der globale Not-Aus aus ist" : ""}.
          </p>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => void save(false)} className="bg-[#D4AF37] px-3 py-2 text-sm font-semibold text-[#1A1A1A]">
              Ausschalten
            </button>
            <button type="button" onClick={() => setConfirmOff(false)} className="border border-white/30 px-3 py-2 text-sm">
              Abbrechen
            </button>
          </div>
        </div>
      )}
      {canManage && (
        <form onSubmit={runTest} className="space-y-3 border-t border-border pt-4">
          <h3 className="text-sm font-semibold">Simulation testen</h3>
          <label className="block text-sm" htmlFor="sim-user">Benutzername</label>
          <input id="sim-user" value={username} onChange={(event) => setUsername(event.target.value)} required maxLength={80} className="w-full rounded border border-border bg-background px-3 py-2 text-sm" />
          <label className="block text-sm" htmlFor="sim-text">Kommentar</label>
          <textarea id="sim-text" value={text} onChange={(event) => setText(event.target.value)} required maxLength={1000} rows={3} className="w-full rounded border border-border bg-background px-3 py-2 text-sm" />
          <button type="submit" disabled={busy} className="bg-[#D4AF37] px-4 py-2 text-sm font-semibold text-[#1A1A1A] disabled:opacity-60">
            Simulation testen
          </button>
        </form>
      )}
      {result && <p className="text-sm">{result}</p>}
      {error && <p className="text-sm text-error">{error}</p>}
    </section>
  );
}

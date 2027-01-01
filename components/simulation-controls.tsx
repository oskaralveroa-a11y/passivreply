"use client";

import { useState } from "react";
import { useSimulationState } from "@/components/simulation-state";
import { describePlannedReply } from "@/lib/zernio/follow-gate";

export default function SimulationControls() {
  const { enabled: on, lockedByEnv, canManage, busy, error: switchError, requestChange } = useSimulationState();
  const [text, setText] = useState("");
  const [username, setUsername] = useState("");
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runTest(event: React.FormEvent) {
    event.preventDefault();
    setTesting(true);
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
        describePlannedReply({
          automationName: payload.data.automationName,
          dmText: payload.data.dmText,
          publicReply: payload.data.publicReply ?? null,
          requireFollow: payload.data.requireFollow,
          followPrompt: payload.data.followPrompt,
          followPromptButton: payload.data.followPromptButton,
        })
      );
    }
    setTesting(false);
  }

  return (
    <section className="panel rounded p-4 sm:p-6 space-y-4">
      <h2 className="text-base font-semibold">Simulationsmodus</h2>
      <p className={`text-sm font-medium ${on ? "text-[#D4AF37]" : "text-[#86efac]"}`}>
        {on
          ? "Simulation aktiv – es werden keine echten Nachrichten gesendet"
          : "LIVE – echter Versand ist eingeschaltet"}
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
          onClick={requestChange}
          className="bg-[#D4AF37] px-4 py-2 text-sm font-semibold text-[#1A1A1A] disabled:opacity-60"
        >
          {on ? "Echten Versand einschalten" : "Simulation wieder einschalten"}
        </button>
      ) : (
        <p className="text-sm text-muted">
          Nur Inhaber und Admins können den Schalter ändern.{" "}
          {on
            ? "Simulation aktiv – es werden keine echten Nachrichten gesendet"
            : "LIVE – echter Versand ist eingeschaltet"}
          .
        </p>
      )}
      {canManage && (
        <form onSubmit={runTest} className="space-y-3 border-t border-border pt-4">
          <h3 className="text-sm font-semibold">Simulation testen</h3>
          <label className="block text-sm" htmlFor="sim-user">Benutzername</label>
          <input id="sim-user" value={username} onChange={(event) => setUsername(event.target.value)} required maxLength={80} className="w-full rounded border border-border bg-background px-3 py-2 text-sm" />
          <label className="block text-sm" htmlFor="sim-text">Kommentar</label>
          <textarea id="sim-text" value={text} onChange={(event) => setText(event.target.value)} required maxLength={1000} rows={3} className="w-full rounded border border-border bg-background px-3 py-2 text-sm" />
          <button type="submit" disabled={busy || testing} className="bg-[#D4AF37] px-4 py-2 text-sm font-semibold text-[#1A1A1A] disabled:opacity-60">
            Simulation testen
          </button>
        </form>
      )}
      {result && <p className="text-sm">{result}</p>}
      {error && <p className="text-sm text-error">{error}</p>}
      {switchError && <p className="text-sm text-error">{switchError}</p>}
    </section>
  );
}

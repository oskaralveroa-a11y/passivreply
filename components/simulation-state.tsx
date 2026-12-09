"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { patchSimulationMode, REAL_SEND_CONFIRM, simulationClick } from "@/lib/simulation-client";

type SimulationState = {
  enabled: boolean;
  canManage: boolean;
  lockedByEnv: boolean;
  busy: boolean;
  error: string | null;
  confirmOpen: boolean;
  requestChange: () => void;
  confirmOff: () => void;
  cancelOff: () => void;
};

const SimulationContext = createContext<SimulationState | null>(null);

export function SimulationStateProvider({
  workspaceId,
  initialEnabled,
  initialCanManage,
  initialLocked,
  children,
}: {
  workspaceId: string;
  initialEnabled: boolean;
  initialCanManage: boolean;
  initialLocked: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [canManage, setCanManage] = useState(initialCanManage);
  const [lockedByEnv, setLockedByEnv] = useState(initialLocked);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/workspace/simulation", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload) => {
        if (cancelled || !payload?.success) return;
        setEnabled(Boolean(payload.data.enabled));
        setCanManage(Boolean(payload.data.canManage));
        setLockedByEnv(Boolean(payload.data.lockedByEnv));
      })
      .catch(() => {
        // The server render stays until the next successful read.
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  async function save(next: boolean) {
    setBusy(true);
    setError(null);
    const result = await patchSimulationMode(next);
    if (!result.ok) {
      if (result.status === 403) {
        setCanManage(false);
        setError("Nur Inhaber und Admins können den Schalter ändern.");
      } else {
        setError("Schalter konnte nicht gespeichert werden.");
      }
      setConfirmOpen(false);
      setBusy(false);
      return;
    }
    setEnabled(result.enabled);
    setConfirmOpen(false);
    setBusy(false);
    router.refresh();
  }

  const value: SimulationState = {
    enabled,
    canManage,
    lockedByEnv,
    busy,
    error,
    confirmOpen,
    requestChange: () => {
      if (!canManage || busy) return;
      if (simulationClick(enabled) === "confirm") setConfirmOpen(true);
      else void save(true);
    },
    confirmOff: () => {
      if (!canManage || busy) return;
      void save(false);
    },
    cancelOff: () => setConfirmOpen(false),
  };

  return (
    <SimulationContext.Provider value={value}>
      {children}
      {confirmOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="simulation-confirm-title"
            className="w-full max-w-md space-y-4 rounded border border-[#D4AF37] bg-[#1A1A1A] p-5 text-white"
          >
            <h2 id="simulation-confirm-title" className="text-base font-semibold">
              Echten Versand einschalten?
            </h2>
            <p className="text-sm">{REAL_SEND_CONFIRM}</p>
            {lockedByEnv && (
              <p className="text-sm text-[#D4AF37]">
                Der globale Not-Aus sperrt den Versand zusätzlich, bis er aus ist.
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={value.confirmOff}
                className="bg-[#D4AF37] px-3 py-2 text-sm font-semibold text-[#1A1A1A] disabled:opacity-60"
              >
                Fortfahren
              </button>
              <button type="button" onClick={value.cancelOff} className="border border-white/30 px-3 py-2 text-sm">
                Abbrechen
              </button>
            </div>
          </div>
        </div>
      )}
    </SimulationContext.Provider>
  );
}

export function useSimulationState() {
  const value = useContext(SimulationContext);
  if (!value) throw new Error("Simulation state is missing");
  return value;
}

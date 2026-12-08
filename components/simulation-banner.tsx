"use client";

import { useEffect, useState } from "react";

export default function SimulationBanner({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);

  useEffect(() => {
    fetch("/api/workspace/simulation", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload) => {
        if (!payload.success) return;
        setOn(Boolean(payload.data.enabled) || Boolean(payload.data.lockedByEnv));
      })
      .catch(() => {
        // The server render stays in place when this check fails.
      });
  }, []);

  if (!on) return null;
  return (
    <p className="rounded border border-[#D4AF37] bg-[#1A1A1A] px-4 py-3 text-sm font-medium text-[#D4AF37]">
      Simulationsmodus aktiv – es werden keine echten DMs verschickt
    </p>
  );
}

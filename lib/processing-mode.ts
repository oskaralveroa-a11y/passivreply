import { instagramProviderMode } from "@/lib/env";

export type ProcessingMode = "inline" | "queue";

/** Queue when a worker is the configured path. Zernio defaults to inline. */
export function processingMode(): ProcessingMode {
  const explicit = process.env.PROCESSING_MODE?.trim().toLowerCase();
  if (explicit === "inline" || explicit === "queue") return explicit;
  return instagramProviderMode() === "zernio" ? "inline" : "queue";
}

/**
 * Hard stop for every Zernio send. Unset follows the provider: dry-run on
 * Zernio, live on the Meta path. Only an explicit false allows sends.
 */
export function zernioDryRunEnv(): boolean {
  const value = process.env.ZERNIO_DRY_RUN?.trim().toLowerCase();
  if (value === "false" || value === "0" || value === "off") return false;
  if (value === "true" || value === "1" || value === "on") return true;
  return instagramProviderMode() === "zernio";
}

export function sendsBlocked(workspaceSimulation: boolean): boolean {
  return zernioDryRunEnv() || workspaceSimulation;
}

export function hourlyDmCap(): number {
  const parsed = Number(process.env.COMMENT_DM_MAX_PER_HOUR ?? "");
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return 750;
}

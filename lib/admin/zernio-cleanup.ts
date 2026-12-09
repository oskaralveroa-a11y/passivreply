import { zernioApiKeyFromEnv } from "@/lib/env";
import { zernioDryRunEnv } from "@/lib/processing-mode";
import { zernioRequest } from "@/lib/zernio/client";

export type ZernioCleanup = {
  simulated: boolean;
  disconnectedAccountIds: string[];
  disconnectedProfileIds: string[];
  failed: { id: string; kind: "account" | "profile"; detail: string }[];
};

async function removeRemote(path: string, apiKey: string) {
  await zernioRequest({ apiKey, path, method: "DELETE" });
}

/** Disconnects accounts that belong only to workspaces being removed. A 404 means Zernio already dropped it. */
export async function cleanupExclusiveZernio(input: {
  accountIds: string[];
  profileIds: string[];
}): Promise<ZernioCleanup> {
  const simulated = zernioDryRunEnv() && (input.accountIds.length > 0 || input.profileIds.length > 0);
  if (input.accountIds.length === 0 && input.profileIds.length === 0) {
    return { simulated: false, disconnectedAccountIds: [], disconnectedProfileIds: [], failed: [] };
  }
  if (simulated) {
    return {
      simulated: true,
      disconnectedAccountIds: input.accountIds,
      disconnectedProfileIds: input.profileIds,
      failed: [],
    };
  }
  const apiKey = zernioApiKeyFromEnv();
  const failed: ZernioCleanup["failed"] = [];
  const disconnectedAccountIds: string[] = [];
  const disconnectedProfileIds: string[] = [];
  if (!apiKey && (input.accountIds.length > 0 || input.profileIds.length > 0)) {
    for (const id of input.accountIds) failed.push({ id, kind: "account", detail: "ZERNIO_API_KEY fehlt" });
    for (const id of input.profileIds) failed.push({ id, kind: "profile", detail: "ZERNIO_API_KEY fehlt" });
    return { simulated: false, disconnectedAccountIds, disconnectedProfileIds, failed };
  }
  for (const id of input.accountIds) {
    try {
      await removeRemote(`/accounts/${encodeURIComponent(id)}`, apiKey!);
      disconnectedAccountIds.push(id);
    } catch (error) {
      const status = error instanceof Error && "code" in error ? Number(error.code) : 0;
      if (status === 404) disconnectedAccountIds.push(id);
      else failed.push({ id, kind: "account", detail: error instanceof Error ? error.message : "Zernio-Fehler" });
    }
  }
  for (const id of input.profileIds) {
    try {
      await removeRemote(`/profiles/${encodeURIComponent(id)}`, apiKey!);
      disconnectedProfileIds.push(id);
    } catch (error) {
      const status = error instanceof Error && "code" in error ? Number(error.code) : 0;
      if (status === 404) disconnectedProfileIds.push(id);
      else failed.push({ id, kind: "profile", detail: error instanceof Error ? error.message : "Zernio-Fehler" });
    }
  }
  return { simulated: false, disconnectedAccountIds, disconnectedProfileIds, failed };
}

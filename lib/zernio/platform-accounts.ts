import { z } from "zod";
import { zernioInstagramId } from "@/lib/zernio/account-id";
import { zernioRequest } from "@/lib/zernio/client";

const accountSchema = z.object({
  _id: z.string().optional(),
  id: z.string().optional(),
  platform: z.string(),
  username: z.string(),
  displayName: z.string().nullish(),
  name: z.string().nullish(),
  platformUserId: z.string().optional(),
  profilePicture: z.string().nullish(),
  profilePictureUrl: z.string().nullish(),
  picture: z.string().nullish(),
  isActive: z.boolean().optional(),
  metadata: z.object({ instagramScopedId: z.string().optional(), profilePicture: z.string().optional() }).nullish(),
});

export type ZernioInstagramAccount = {
  id: string;
  instagramId: string;
  username: string;
  name: string | null;
  profilePictureUrl: string | null;
};

function pictureOf(account: z.infer<typeof accountSchema>): string | null {
  return account.profilePictureUrl || account.profilePicture || account.picture || account.metadata?.profilePicture || null;
}

export function parseInstagramAccounts(payload: unknown): ZernioInstagramAccount[] {
  const record = z.object({
    accounts: z.array(accountSchema).optional(),
    data: z.array(accountSchema).optional(),
  }).parse(payload);
  return (record.accounts ?? record.data ?? [])
    .filter((account) => account.platform === "instagram" && account.isActive !== false)
    .map((account) => {
      const id = account._id ?? account.id;
      const instagramId = zernioInstagramId(account);
      if (!id || !instagramId) return null;
      return {
        id,
        instagramId,
        username: account.username.replace(/^@/, ""),
        name: account.displayName ?? account.name ?? null,
        profilePictureUrl: pictureOf(account),
      };
    })
    .filter((account): account is ZernioInstagramAccount => account !== null);
}

export async function listZernioInstagramAccounts(apiKey: string): Promise<ZernioInstagramAccount[]> {
  const payload = await zernioRequest<unknown>({
    apiKey,
    path: "/accounts?platform=instagram",
  });
  return parseInstagramAccounts(payload);
}

export function unlinkAccountPatch() {
  return { explicitlyLinked: false };
}

export function linkedAccountWrite(account: ZernioInstagramAccount) {
  return {
    instagramId: account.instagramId,
    username: account.username,
    name: account.name,
    profilePictureUrl: account.profilePictureUrl,
    provider: "ZERNIO" as const,
    zernioAccountId: account.id,
    explicitlyLinked: true,
    accessToken: "",
    tokenExpiresAt: null,
    webhookSubscribed: true,
  };
}

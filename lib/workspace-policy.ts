/**
 * Rules for which workspace is active and who may open another one.
 * Kept free of database and cookie access so the tests stay local.
 */

export function workspaceNameForNewUser(input: {
  email?: string | null;
  isPlatformOwner: boolean;
  defaultName?: string | null;
}): string {
  const configured = input.defaultName?.trim();
  if (input.isPlatformOwner && configured) return configured;
  const local = input.email?.split("@")[0]?.trim();
  if (local) return `${local}'s workspace`;
  return "My workspace";
}

/** Creating a further workspace is a platform-admin action. Invited members do not get it. */
export function canCreateAdditionalWorkspace(platformRole: string | null | undefined): boolean {
  return platformRole === "PLATFORM_ADMIN";
}

export function pickActiveMembership<T extends { workspaceId: string }>(
  memberships: T[],
  preferredId: string | null | undefined
): T | null {
  if (memberships.length === 0) return null;
  if (preferredId) {
    const chosen = memberships.find((membership) => membership.workspaceId === preferredId);
    if (chosen) return chosen;
  }
  return memberships[0];
}

export function normalizeWorkspaceName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > 80) return null;
  if (/[\u0000-\u001f]/.test(name)) return null;
  return name;
}

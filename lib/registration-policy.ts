/**
 * Who may create or enter an account.
 *
 * ALLOWED_EMAILS, when set, is a hard allowlist (existing behaviour).
 * INVITE_ONLY defaults to on for PassivReply: a new address needs a platform
 * invite or PLATFORM_OWNER_EMAIL. People who already have a user row can
 * sign in again. Unverified addresses are rejected by the caller before this
 * runs when the provider says so.
 */

export function isInviteOnlyRegistration(
  value: string | undefined = process.env.INVITE_ONLY
): boolean {
  if (value === undefined || value.trim() === "") return true;
  return value.trim().toLowerCase() !== "false" && value.trim() !== "0";
}

export function isPlatformOwnerEmail(
  email: string | null | undefined,
  owner: string | undefined = process.env.PLATFORM_OWNER_EMAIL
): boolean {
  if (!email || !owner?.trim()) return false;
  return email.trim().toLowerCase() === owner.trim().toLowerCase();
}

export type RegistrationDecision = "allow" | "deny";

export function decideRegistration(input: {
  email: string | null | undefined;
  /** Result of the ALLOWED_EMAILS check. True when the list is empty. */
  passesAllowlist: boolean;
  inviteOnly: boolean;
  isExistingUser: boolean;
  hasValidInvite: boolean;
  isPlatformOwner: boolean;
}): RegistrationDecision {
  if (!input.passesAllowlist) return "deny";
  if (!input.inviteOnly) return "allow";
  if (!input.email?.trim()) return "deny";
  if (input.isPlatformOwner || input.isExistingUser || input.hasValidInvite) {
    return "allow";
  }
  return "deny";
}

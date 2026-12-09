import NextAuth, { type NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import Nodemailer from "next-auth/providers/nodemailer";
import Resend from "next-auth/providers/resend";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db/client";
import { getActiveWorkspaceForUser } from "@/lib/active-workspace";
import { ensureWorkspaceForUser } from "@/lib/workspace";
import {
  googleClientId,
  googleClientSecret,
  isEmailAllowedToSignIn,
  isGoogleAuthConfigured,
} from "@/lib/env";
import {
  decideRegistration,
  isInviteOnlyRegistration,
  isPlatformOwnerEmail,
} from "@/lib/registration-policy";

export { isGoogleAuthConfigured };

type AdapterPrismaClient = Parameters<typeof PrismaAdapter>[0];

const emailFrom = process.env.EMAIL_FROM ?? "OpenReply <login@example.com>";
// Setting EMAIL_SERVER switches magic links to your own SMTP server, for
// self-hosters who do not want a third-party mail service. Resend stays the
// default, so an existing deployment is unaffected.
const smtpServer = process.env.EMAIL_SERVER;

/**
 * Provider id the login form has to sign in with. It differs per transport,
 * so it is derived here rather than hardcoded at the call site.
 */
export const EMAIL_PROVIDER_ID = smtpServer ? "nodemailer" : "resend";

const googleId = googleClientId();
const googleSecret = googleClientSecret();
const googleProvider =
  googleId && googleSecret
    ? Google({
        clientId: googleId,
        clientSecret: googleSecret,
        // OIDC: Auth.js checks issuer, audience, state and PKCE.
        checks: ["pkce", "state"],
        authorization: {
          params: {
            scope: "openid email profile",
            prompt: "select_account",
          },
        },
      })
    : null;

async function registrationAllowed(email: string | null | undefined): Promise<boolean> {
  const passesAllowlist = isEmailAllowedToSignIn(email);
  const inviteOnly = isInviteOnlyRegistration();
  if (!inviteOnly) {
    return (
      decideRegistration({
        email,
        passesAllowlist,
        inviteOnly: false,
        isExistingUser: false,
        hasValidInvite: false,
        isPlatformOwner: false,
      }) === "allow"
    );
  }

  const normalized = email?.trim().toLowerCase() ?? "";
  let isExistingUser = false;
  let hasValidInvite = false;
  if (passesAllowlist && normalized && !isPlatformOwnerEmail(email)) {
    const existing = await prisma.user.findFirst({
      where: { email: { equals: normalized, mode: "insensitive" } },
      select: { id: true },
    });
    isExistingUser = Boolean(existing);
    if (!isExistingUser) {
      const invite = await prisma.platformInvite.findFirst({
        where: {
          email: { equals: normalized, mode: "insensitive" },
          revokedAt: null,
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: { id: true },
      });
      hasValidInvite = Boolean(invite);
    }
  }

  return (
    decideRegistration({
      email,
      passesAllowlist,
      inviteOnly: true,
      isExistingUser,
      hasValidInvite,
      isPlatformOwner: isPlatformOwnerEmail(email),
    }) === "allow"
  );
}

export const authConfig = {
  adapter: PrismaAdapter(prisma as unknown as AdapterPrismaClient),
  providers: [
    ...(googleProvider ? [googleProvider] : []),
    smtpServer
      ? Nodemailer({ server: smtpServer, from: emailFrom })
      : Resend({
          apiKey: process.env.RESEND_API_KEY ?? "missing-resend-api-key",
          from: emailFrom,
        }),
  ],
  callbacks: {
    // Runs before the magic link is sent, so a blocked address never receives
    // one, and again when the link is verified. Google is limited to a
    // verified email. Unverified addresses are not linked to an existing user
    // (allowDangerousEmailAccountLinking stays off).
    async signIn({ user, account, profile }) {
      if (account?.provider === "google") {
        const verified = (profile as { email_verified?: boolean } | undefined)
          ?.email_verified;
        if (verified !== true) return false;
      }
      if (user.email) {
        const existing = await prisma.user.findFirst({
          where: { email: { equals: user.email, mode: "insensitive" } },
          select: { disabled: true },
        });
        if (existing?.disabled) return false;
      }
      return registrationAllowed(user?.email);
    },
    async session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
      }
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      if (user.id && isPlatformOwnerEmail(user.email)) {
        await prisma.user.update({
          where: { id: user.id },
          data: { platformRole: "PLATFORM_ADMIN" },
        });
      }
      if (user.email) {
        await prisma.platformInvite.updateMany({
          where: {
            email: { equals: user.email, mode: "insensitive" },
            acceptedAt: null,
            revokedAt: null,
          },
          data: { acceptedAt: new Date() },
        });
      }
      if (user.id) {
        await ensureWorkspaceForUser(user.id, user.email);
      }
    },
  },
  pages: {
    signIn: "/login",
    verifyRequest: "/verify-request",
  },
  session: {
    strategy: "database",
    maxAge: 14 * 24 * 60 * 60,
  },
  trustHost: true,
  secret: process.env.NEXTAUTH_SECRET,
} satisfies NextAuthConfig;

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);

export async function getCurrentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function getCurrentWorkspaceId(): Promise<string | null> {
  const userId = await getCurrentUserId();
  if (!userId) return null;
  const active = await getActiveWorkspaceForUser(userId);
  return active.workspace.id;
}

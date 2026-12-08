/**
 * Inserts the three @passivstrategie campaigns as inactive drafts.
 * Safe to run more than once. Does not send messages and does not store a real token.
 *
 *   DATABASE_URL=... npx tsx scripts/seed-example-campaigns.ts
 */
import { prisma } from "../lib/db/client";
import {
  EXAMPLE_DRAFT_GOAL,
  EXAMPLE_PUBLIC_REPLY,
  PASSIVSTRATEGIE_DRAFTS,
} from "../lib/campaigns/example-drafts";

const SEED_USER_EMAIL = process.env.SEED_OWNER_EMAIL ?? "seed@passivreply.invalid";
const SEED_INSTAGRAM_ID = "seed-passivstrategie";

async function main() {
  const user = await prisma.user.upsert({
    where: { email: SEED_USER_EMAIL },
    update: {},
    create: {
      email: SEED_USER_EMAIL,
      name: "PassivReply Seed (keine echte Anmeldung)",
      emailVerified: new Date(),
    },
  });

  let workspace = await prisma.workspace.findFirst({
    where: { ownerId: user.id, name: "Passivstrategie" },
  });
  if (!workspace) {
    workspace = await prisma.workspace.create({
      data: {
        name: "Passivstrategie",
        ownerId: user.id,
        members: { create: { userId: user.id, role: "OWNER" } },
      },
    });
  }

  const account = await prisma.instagramAccount.upsert({
    where: { instagramId: SEED_INSTAGRAM_ID },
    update: { username: "passivstrategie", webhookSubscribed: false },
    create: {
      workspaceId: workspace.id,
      instagramId: SEED_INSTAGRAM_ID,
      username: "passivstrategie",
      name: "BEISPIELDATEN — nicht verbunden",
      accessToken: "seed-not-a-real-token",
      webhookSubscribed: false,
      provider: "META",
      metaLogin: "INSTAGRAM",
    },
  });

  for (const draft of PASSIVSTRATEGIE_DRAFTS) {
    await prisma.automation.upsert({
      where: { id: draft.id },
      update: {
        name: draft.name,
        keywords: [draft.keyword],
        dmMessage: draft.dmMessage,
        isActive: false,
        testMode: true,
        matchMode: "WHOLE_WORD",
        wholeWordMatch: true,
        matchAnyPost: true,
        publicReplyEnabled: false,
        publicReplyMessage: EXAMPLE_PUBLIC_REPLY,
        goal: EXAMPLE_DRAFT_GOAL,
      },
      create: {
        id: draft.id,
        workspaceId: workspace.id,
        instagramAccountId: account.id,
        name: draft.name,
        keywords: [draft.keyword],
        dmMessage: draft.dmMessage,
        isActive: false,
        testMode: true,
        matchMode: "WHOLE_WORD",
        wholeWordMatch: true,
        matchAnyPost: true,
        publicReplyEnabled: false,
        publicReplyMessage: EXAMPLE_PUBLIC_REPLY,
        goal: EXAMPLE_DRAFT_GOAL,
      },
    });
  }

  console.log(
    `Seeded ${PASSIVSTRATEGIE_DRAFTS.length} inactive drafts in workspace ${workspace.id}.`
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

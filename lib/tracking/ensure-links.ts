import { prisma } from "@/lib/db/client";
import { extractFirstUrl } from "@/lib/tracking/message";
import { TRACKED_LINK_ORDER } from "@/lib/tracking/link-order";
import { generateTrackedLinkSlug } from "@/lib/tracking/server";
import { PRIMARY_LINK_LABEL } from "@/lib/campaigns/links";

export type EnsuredLink = { slug: string; destinationUrl: string };

/**
 * Campaigns whose DM text contains a raw URL but no TrackedLink never rewrite
 * that URL, so clicks cannot be counted. Create the missing row from the URL
 * already stored in the message. The stored DM text itself is not rewritten.
 */
export async function ensureTrackedLinksForAutomation(input: {
  workspaceId: string;
  automationId: string;
  dmMessage: string;
  existing?: EnsuredLink[];
}): Promise<EnsuredLink[]> {
  if (input.existing && input.existing.length > 0) return input.existing;
  if (typeof prisma.trackedLink?.findMany !== "function") return input.existing ?? [];

  const current = await prisma.trackedLink.findMany({
    where: { automationId: input.automationId },
    orderBy: TRACKED_LINK_ORDER,
    select: { slug: true, destinationUrl: true },
  });
  if (current.length > 0) return current;

  const destinationUrl = extractFirstUrl(input.dmMessage);
  if (!destinationUrl) return [];

  try {
    const created = await prisma.trackedLink.create({
      data: {
        workspaceId: input.workspaceId,
        automationId: input.automationId,
        slug: generateTrackedLinkSlug(),
        label: PRIMARY_LINK_LABEL,
        destinationUrl,
        position: 0,
      },
      select: { slug: true, destinationUrl: true },
    });
    return [created];
  } catch {
    return prisma.trackedLink.findMany({
      where: { automationId: input.automationId },
      orderBy: TRACKED_LINK_ORDER,
      select: { slug: true, destinationUrl: true },
    });
  }
}

export async function ensureWorkspaceTrackedLinks(workspaceId: string) {
  if (typeof prisma.automation?.findMany !== "function") return;
  const campaigns = await prisma.automation.findMany({
    where: { workspaceId },
    select: { id: true, dmMessage: true, trackedLinks: { select: { slug: true }, take: 1 } },
  });
  for (const campaign of campaigns) {
    if (campaign.trackedLinks.length > 0) continue;
    await ensureTrackedLinksForAutomation({
      workspaceId,
      automationId: campaign.id,
      dmMessage: campaign.dmMessage,
      existing: [],
    });
  }
}

export function destinationFromCampaign(input: {
  trackedDestinationUrl?: string | null;
  dmMessage: string;
}) {
  const explicit = input.trackedDestinationUrl?.trim();
  if (explicit) return explicit;
  return extractFirstUrl(input.dmMessage) ?? "";
}

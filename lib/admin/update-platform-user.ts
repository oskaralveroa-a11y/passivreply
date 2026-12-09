import { prisma } from "@/lib/db/client";
import { emailsMatch, updateUserSchema } from "@/lib/admin/manage-users";

export async function updatePlatformUser(input: {
  actorUserId: string;
  targetUserId: string;
  body: unknown;
}): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const parsed = updateUserSchema.safeParse(input.body);
  if (!parsed.success) return { ok: false, status: 400, error: "Eingabe ungültig." };
  const email = parsed.data.email.trim().toLowerCase();
  const name = parsed.data.name?.trim() ? parsed.data.name.trim() : null;
  const taken = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" }, NOT: { id: input.targetUserId } },
    select: { id: true },
  });
  if (taken) return { ok: false, status: 409, error: "Diese E-Mail ist schon vergeben." };

  const current = await prisma.user.findUnique({
    where: { id: input.targetUserId },
    include: { workspaceMembers: { select: { workspaceId: true, role: true, workspace: { select: { ownerId: true } } } } },
  });
  if (!current) return { ok: false, status: 404, error: "Benutzer nicht gefunden." };

  for (const change of parsed.data.memberships) {
    const membership = current.workspaceMembers.find((item) => item.workspaceId === change.workspaceId);
    if (!membership) return { ok: false, status: 400, error: "Workspace-Mitgliedschaft fehlt." };
    if (membership.workspace.ownerId === input.targetUserId && change.role !== "OWNER") {
      return { ok: false, status: 400, error: "Die Inhaber-Rolle bleibt, solange die Person den Workspace besitzt." };
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: input.targetUserId },
      data: { name, email, disabled: parsed.data.disabled },
    });
    for (const change of parsed.data.memberships) {
      await tx.workspaceMember.update({
        where: { workspaceId_userId: { workspaceId: change.workspaceId, userId: input.targetUserId } },
        data: { role: change.role },
      });
    }
    await tx.auditLog.create({
      data: {
        actorUserId: input.actorUserId,
        action: "admin.user.update",
        targetType: "user",
        targetId: input.targetUserId,
        metadata: {
          email,
          disabled: parsed.data.disabled,
          memberships: parsed.data.memberships,
          previousEmail: current.email,
        },
      },
    });
  });

  if (!emailsMatch(current.email, email) || parsed.data.disabled) {
    // Sessions of a renamed address or a blocked person must not stay valid.
    await prisma.session.deleteMany({ where: { userId: input.targetUserId } });
  }
  return { ok: true };
}

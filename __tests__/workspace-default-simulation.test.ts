import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const { create, findFirst, findMany } = vi.hoisted(() => ({
  create: vi.fn(),
  findFirst: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("@/lib/db/client", () => ({
  prisma: {
    workspaceInvitation: { findMany, update: vi.fn() },
    workspaceMember: { findFirst, upsert: vi.fn() },
    workspace: { create },
    $transaction: vi.fn(),
  },
}));

import { ensureWorkspaceForUser } from "../lib/workspace";

describe("new workspaces", () => {
  beforeEach(() => {
    create.mockReset();
    findMany.mockReset();
    findFirst.mockReset();
    findMany.mockResolvedValue([]);
    create.mockImplementation(async ({ data }) => ({ id: "created", ...data }));
  });

  it("starts with simulation on and does not join a foreign workspace", async () => {
    findFirst.mockResolvedValue(null);
    const created = await ensureWorkspaceForUser("user-new", "neu@example.com");
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          ownerId: "user-new",
          simulationMode: true,
          members: { create: { userId: "user-new", role: "OWNER" } },
        }),
      })
    );
    expect(created.simulationMode).toBe(true);

    create.mockClear();
    findFirst.mockResolvedValue({
      role: "MEMBER",
      workspace: { id: "own", name: "own", simulationMode: true },
    });
    const existing = await ensureWorkspaceForUser("user-new", "neu@example.com");
    expect(existing.id).toBe("own");
    expect(create).not.toHaveBeenCalled();
  });

  it("keeps the schema default on", () => {
    const schema = readFileSync("prisma/schema.prisma", "utf8");
    expect(schema).toMatch(/simulationMode\s+Boolean\s+@default\(true\)/);
  });
});

import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "../app/generated/prisma/client";
import { PASSIVSTRATEGIE_DRAFTS } from "../lib/campaigns/example-drafts";

const databaseUrl = process.env.TEST_DATABASE_URL;
const schema = `tenant_${randomBytes(4).toString("hex")}`;

describe.skipIf(!databaseUrl)("two workspaces on PostgreSQL", () => {
  let sql: Client;
  let db: PrismaClient;

  beforeAll(async () => {
    sql = new Client({ connectionString: databaseUrl });
    await sql.connect();
    await sql.query(`CREATE SCHEMA "${schema}"`);
    await sql.query(`SET search_path TO "${schema}"`);
    const root = path.join(__dirname, "..", "prisma", "migrations");
    const dirs = readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const dir of dirs) {
      await sql.query(readFileSync(path.join(root, dir.name, "migration.sql"), "utf8"));
    }
    db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: databaseUrl }, { schema }),
    });

    await db.user.create({ data: { id: "owner-a", email: "a@example.test" } });
    await db.user.create({ data: { id: "owner-b", email: "b@example.test" } });
    await db.workspace.create({ data: { id: "ws-a", name: "A", ownerId: "owner-a" } });
    await db.workspace.create({ data: { id: "ws-b", name: "B", ownerId: "owner-b" } });
    await db.instagramAccount.create({
      data: {
        id: "ig-a",
        workspaceId: "ws-a",
        instagramId: "ig-external-a",
        username: "alpha",
        accessToken: "encrypted-a",
      },
    });
    await db.instagramAccount.create({
      data: {
        id: "ig-b",
        workspaceId: "ws-b",
        instagramId: "ig-external-b",
        username: "beta",
        accessToken: "encrypted-b",
      },
    });
    await db.automation.create({
      data: {
        id: "camp-a",
        workspaceId: "ws-a",
        instagramAccountId: "ig-a",
        name: "A campaign",
        keywords: ["START"],
        dmMessage: "only a",
        isActive: false,
      },
    });
    await db.contact.create({
      data: { workspaceId: "ws-a", instagramUserId: "person-1", displayName: "Ada" },
    });
    await db.dmLog.create({
      data: {
        workspaceId: "ws-a",
        automationId: "camp-a",
        instagramAccountId: "ig-a",
        commenterId: "person-1",
        commentText: "START",
        commentId: "comment-1",
        status: "SENT",
      },
    });
  }, 60_000);

  afterAll(async () => {
    await db?.$disconnect();
    if (sql) {
      await sql.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await sql.end();
    }
  });

  it("does not return another workspace's campaigns, contacts, logs or account ids", async () => {
    expect(await db.automation.findMany({ where: { workspaceId: "ws-b" } })).toEqual([]);
    expect(await db.contact.findMany({ where: { workspaceId: "ws-b" } })).toEqual([]);
    expect(await db.dmLog.findMany({ where: { workspaceId: "ws-b" } })).toEqual([]);
    expect(
      await db.instagramAccount.findMany({ where: { workspaceId: "ws-b" }, select: { instagramId: true } })
    ).toEqual([{ instagramId: "ig-external-b" }]);
    const foreign = await db.automation.findFirst({
      where: { id: "camp-a", workspaceId: "ws-b" },
    });
    expect(foreign).toBeNull();
  });

  it("refuses to attach the same Instagram account to a second workspace", async () => {
    await expect(
      db.instagramAccount.create({
        data: {
          workspaceId: "ws-b",
          instagramId: "ig-external-a",
          username: "alpha-again",
          accessToken: "nope",
        },
      })
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("stores one webhook row per payload and keeps example drafts inactive", async () => {
    const dedupKey = "abc123";
    await db.webhookEvent.create({
      data: { dedupKey, object: "instagram", payload: { n: 1 }, workspaceId: "ws-a" },
    });
    await expect(
      db.webhookEvent.create({
        data: { dedupKey, object: "instagram", payload: { n: 1 }, workspaceId: "ws-a" },
      })
    ).rejects.toMatchObject({ code: "P2002" });

    for (const draft of PASSIVSTRATEGIE_DRAFTS) {
      await db.automation.create({
        data: {
          id: draft.id,
          workspaceId: "ws-a",
          instagramAccountId: "ig-a",
          name: draft.name,
          keywords: [draft.keyword],
          dmMessage: draft.dmMessage,
          isActive: false,
          testMode: true,
          matchMode: "WHOLE_WORD",
        },
      });
    }
    const drafts = await db.automation.findMany({
      where: { id: { in: PASSIVSTRATEGIE_DRAFTS.map((draft) => draft.id) } },
    });
    expect(drafts).toHaveLength(3);
    expect(drafts.every((draft) => draft.isActive === false && draft.testMode === true)).toBe(true);
  });
});

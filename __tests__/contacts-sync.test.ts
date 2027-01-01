import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("contact backfill migration", () => {
  it("only inserts or updates Contact rows", () => {
    const sql = readFileSync(
      resolve("prisma/migrations/20270101140000_backfill_contacts_from_dmlog/migration.sql"),
      "utf8"
    );
    expect(sql).toContain('INSERT INTO "Contact"');
    expect(sql).toContain("ON CONFLICT");
    expect(sql).not.toMatch(/UPDATE "Automation"/);
    expect(sql).not.toMatch(/UPDATE "Workspace"/);
    expect(sql).not.toMatch(/DELETE FROM/);
  });
});

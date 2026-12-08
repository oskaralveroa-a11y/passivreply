import { describe, expect, it } from "vitest";
import { withLibpqSslCompat } from "../lib/db/client";

describe("Supabase TLS compatibility", () => {
  it("adds libpq compatibility when sslmode=require would otherwise verify the chain", () => {
    const input =
      "postgresql://user:placeholder@aws-1-eu-central-2.pooler.supabase.com:6543/postgres?sslmode=require&pgbouncer=true";
    expect(withLibpqSslCompat(input)).toBe(`${input}&uselibpqcompat=true`);
  });

  it("leaves an already compatible URL and non-require URLs unchanged", () => {
    const compatible =
      "postgresql://user:placeholder@localhost:5432/postgres?sslmode=require&uselibpqcompat=true";
    expect(withLibpqSslCompat(compatible)).toBe(compatible);
    const local = "postgresql://user:placeholder@localhost:5432/openreply";
    expect(withLibpqSslCompat(local)).toBe(local);
  });
});

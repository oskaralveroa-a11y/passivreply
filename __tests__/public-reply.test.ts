import { describe, expect, it, vi } from "vitest";
import { pickPublicReply, PUBLIC_REPLY_SUGGESTIONS, reservePublicReply } from "../lib/campaigns/public-reply";

const create = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db/client", () => ({
  prisma: { publicReplyClaim: { create } },
}));

describe("public reply variants", () => {
  it("offers ten calm suggestions, including the two requested lines", () => {
    expect(PUBLIC_REPLY_SUGGESTIONS).toHaveLength(10);
    expect(PUBLIC_REPLY_SUGGESTIONS).toContain("Schau in deine DMs 📩");
    expect(PUBLIC_REPLY_SUGGESTIONS).toContain("Ist unterwegs zu dir ✨");
    expect(PUBLIC_REPLY_SUGGESTIONS.join(" ")).not.toMatch(/ß/);
  });

  it("does not repeat the previous variant when another one exists", () => {
    const variants = ["eins", "zwei", "drei"];
    expect(pickPublicReply(variants, "zwei", () => 0)).toBe("eins");
    expect(pickPublicReply(variants, "eins", () => 0.99)).toBe("drei");
    expect(pickPublicReply(["nur diese"], "nur diese", () => 0)).toBe("nur diese");
  });

  it("reserves one public reply per comment id", async () => {
    create.mockReset();
    create.mockResolvedValueOnce({ commentId: "c1" });
    create.mockRejectedValueOnce({ code: "P2002" });
    await expect(reservePublicReply("c1", "camp-a")).resolves.toBe(true);
    await expect(reservePublicReply("c1", "camp-b")).resolves.toBe(false);
  });
});

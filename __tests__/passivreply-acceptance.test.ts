import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { RateLimitError } from "../lib/meta/client";
import { hasLegacyUnconfirmedDelivery } from "../lib/instagram/delivery-errors";
import { verifyWebhookSignature } from "../lib/meta/webhook";
import { parseMetaSignedRequest } from "../lib/meta/data-deletion";
import { decideRegistration } from "../lib/registration-policy";
import {
  PRIVATE_REPLY_WINDOW_MS,
  decideSend,
  isOptOutMessage,
} from "../lib/send-policy";
import { backoffDelayMs, isPermanentHttpStatus, isTransientHttpStatus } from "../lib/queue/backoff";
import { commentJobId } from "../lib/queue/client";
import { neutralizeSpreadsheetFormula, toCsv } from "../lib/utils/csv";
import { PASSIVSTRATEGIE_DRAFTS } from "../lib/campaigns/example-drafts";

describe("registration stays invite-only", () => {
  it("rejects a stranger and allows an invite, an existing user, or the owner", () => {
    const base = {
      email: "person@example.com",
      passesAllowlist: true,
      inviteOnly: true,
      isExistingUser: false,
      hasValidInvite: false,
      isPlatformOwner: false,
    };
    expect(decideRegistration(base)).toBe("deny");
    expect(decideRegistration({ ...base, hasValidInvite: true })).toBe("allow");
    expect(decideRegistration({ ...base, isExistingUser: true })).toBe("allow");
    expect(decideRegistration({ ...base, isPlatformOwner: true })).toBe("allow");
    expect(decideRegistration({ ...base, passesAllowlist: false, isPlatformOwner: true })).toBe("deny");
    expect(decideRegistration({ ...base, inviteOnly: false })).toBe("allow");
  });
});

describe("webhook signature", () => {
  it("rejects a missing, tampered or cross-signed body", () => {
    process.env.FACEBOOK_APP_SECRET = "app-secret";
    process.env.INSTAGRAM_APP_SECRET = "ig-secret";
    const body = '{"object":"instagram"}';
    const good = "sha256=" + createHmac("sha256", "app-secret").update(body).digest("hex");
    expect(verifyWebhookSignature(body, good)).toBe(true);
    expect(verifyWebhookSignature(body + " ", good)).toBe(false);
    expect(verifyWebhookSignature(body, null)).toBe(false);
    expect(verifyWebhookSignature(body, "sha256=abcd")).toBe(false);
  });
});

describe("one job id per comment", () => {
  it("is stable, so a replayed event does not enqueue a second job", () => {
    expect(commentJobId("1789", "c1")).toBe(commentJobId("1789", "c1"));
    expect(commentJobId("1789", "c1")).not.toBe(commentJobId("1789", "c2"));
  });
});

describe("send gates", () => {
  const now = new Date("2026-12-08T12:00:00.000Z");
  const open = {
    isActive: true,
    killSwitchOn: false,
    optedOut: false,
    blocked: false,
    optOutMessage: false,
    testMode: false,
    cooldownMinutes: 0,
    lastDmAt: null,
    now,
    commentedAt: now,
  };

  it("does not send when paused, opted out, outside the window, cooling down, or killed", () => {
    expect(decideSend({ ...open, isActive: false })).toBe("SKIPPED_PAUSED");
    expect(decideSend({ ...open, optedOut: true })).toBe("SKIPPED_OPTOUT");
    expect(decideSend({ ...open, blocked: true })).toBe("SKIPPED_OPTOUT");
    expect(decideSend({ ...open, optOutMessage: true })).toBe("SKIPPED_OPTOUT");
    expect(isOptOutMessage("Bitte STOP")).toBe(true);
    expect(isOptOutMessage("stoppen")).toBe(false);
    expect(
      decideSend({
        ...open,
        commentedAt: new Date(now.getTime() - PRIVATE_REPLY_WINDOW_MS - 1000),
      })
    ).toBe("SKIPPED_WINDOW");
    expect(
      decideSend({
        ...open,
        cooldownMinutes: 60,
        lastDmAt: new Date(now.getTime() - 10 * 60_000),
      })
    ).toBe("SKIPPED_COOLDOWN");
    expect(decideSend({ ...open, killSwitchOn: true })).toBe("SKIPPED_KILLSWITCH");
    expect(decideSend({ ...open, testMode: true })).toBe("SKIPPED_TEST");
    expect(decideSend(open)).toBeNull();
  });
});

describe("retries", () => {
  it("treats 429 and 5xx as transient and other 4xx as permanent", () => {
    expect(isTransientHttpStatus(429)).toBe(true);
    expect(isTransientHttpStatus(500)).toBe(true);
    expect(isTransientHttpStatus(503)).toBe(true);
    expect(isPermanentHttpStatus(400)).toBe(true);
    expect(isPermanentHttpStatus(429)).toBe(false);
  });

  it("backs off with jitter and does not treat an unknown Meta outcome as a clean failure", () => {
    expect(backoffDelayMs(1, () => 0)).toBe(5 * 60 * 1000);
    expect(backoffDelayMs(1, () => 0.999)).toBeGreaterThan(5 * 60 * 1000);
    expect(backoffDelayMs(3, () => 0)).toBe(45 * 60 * 1000);
    expect(new RateLimitError("slow", undefined, undefined, 4).name).toBe("RateLimitError");
    expect(hasLegacyUnconfirmedDelivery("MetaApiError 1: An unknown error has occurred.")).toBe(true);
    expect(hasLegacyUnconfirmedDelivery("MetaApiError 10: permission")).toBe(false);
  });
});

describe("csv export", () => {
  it("neutralises spreadsheet formulas", () => {
    expect(neutralizeSpreadsheetFormula("=cmd()")).toBe("'=cmd()");
    expect(neutralizeSpreadsheetFormula("+1")).toBe("'+1");
    expect(neutralizeSpreadsheetFormula("-1")).toBe("'-1");
    expect(neutralizeSpreadsheetFormula("@sum")).toBe("'@sum");
    expect(neutralizeSpreadsheetFormula("ok")).toBe("ok");
    expect(toCsv(["name"], [["=HYPERLINK(\"http://evil\")"]])).toContain("'=HYPERLINK");
  });
});

describe("example drafts", () => {
  it("keeps the three chapter-12 messages as placeholders", () => {
    expect(PASSIVSTRATEGIE_DRAFTS.map((draft) => draft.keyword)).toEqual(["START", "HOOK", "CARLA"]);
    for (const draft of PASSIVSTRATEGIE_DRAFTS) {
      expect(draft.dmMessage).toContain("[BESTÄTIGTER_LINK]");
      expect(draft.dmMessage.toLowerCase()).not.toContain("garantie");
    }
  });
});

describe("meta signed request", () => {
  it("accepts a request signed with the app secret and rejects a bad one", () => {
    const payload = Buffer.from(JSON.stringify({ user_id: "218471", algorithm: "HMAC-SHA256" })).toString("base64url");
    const sig = createHmac("sha256", "secret").update(payload).digest("base64url");
    expect(parseMetaSignedRequest(`${sig}.${payload}`, ["secret"])?.user_id).toBe("218471");
    expect(parseMetaSignedRequest(`${sig}.${payload}`, ["other"])).toBeNull();
  });
});

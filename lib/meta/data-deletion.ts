import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export interface SignedRequestPayload {
  algorithm?: string;
  user_id?: string;
  issued_at?: number;
  expires?: number;
}

function base64UrlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  return Buffer.from(padded + pad, "base64");
}

/**
 * Meta data-deletion callback: signed_request is
 * base64url(hmac).base64url(json). The signature covers the encoded payload,
 * not the decoded JSON. Compare with a timing-safe equal.
 */
export function parseMetaSignedRequest(
  signedRequest: string,
  secrets: string[]
): SignedRequestPayload | null {
  const [encodedSig, payload] = signedRequest.split(".", 2);
  if (!encodedSig || !payload) return null;
  const sig = base64UrlDecode(encodedSig);
  const usable = secrets.filter(Boolean);
  const valid = usable.some((secret) => {
    const expected = createHmac("sha256", secret).update(payload).digest();
    if (expected.length !== sig.length) return false;
    return timingSafeEqual(expected, sig);
  });
  if (!valid) return null;
  try {
    return JSON.parse(base64UrlDecode(payload).toString("utf8")) as SignedRequestPayload;
  } catch {
    return null;
  }
}

export function newConfirmationCode(): string {
  return randomBytes(9).toString("base64url");
}

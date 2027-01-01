import { resolveMatchMode } from "@/lib/send-policy";
import { matchKeywords } from "@/lib/utils/keyword-matcher";

export function previewCommentMatch(input: {
  text: string;
  keywords: string[];
  matchAnyWord?: boolean;
  matchMode?: "EXACT" | "WHOLE_WORD" | "CONTAINS" | null;
  wholeWordMatch?: boolean;
}) {
  const mode = resolveMatchMode(input);
  if (mode === "any") {
    return { matched: input.text.trim().length > 0, matchedKeyword: null, mode };
  }
  const result = matchKeywords(input.text, input.keywords, mode !== "contains", mode);
  return { ...result, mode };
}

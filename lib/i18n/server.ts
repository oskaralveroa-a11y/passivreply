import { cache } from "react";
import { cookies } from "next/headers";
import { createI18n, LOCALE_COOKIE, resolveLocale } from "./index";

export const getI18n = cache(async () => {
  const cookieStore = await cookies();
  const raw = cookieStore.get(LOCALE_COOKIE)?.value;
  // PassivReply speaks German unless a person picked another language.
  if (!raw) return createI18n("de-CH");
  return createI18n(resolveLocale(raw));
});

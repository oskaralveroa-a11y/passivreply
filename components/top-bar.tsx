"use client";

/**
 * Top Bar
 *
 * Page title, mobile hamburger, and connection status.
 */

import { SimulationToggle } from "@/components/simulation-toggle";
import { useI18n } from "@/lib/i18n/provider";
import { usePathname } from "next/navigation";

const pageTitles: Record<string, string> = {
  "/dashboard": "Übersicht",
  "/overview": "Überblick",
  "/inbox": "Postfach",
  "/campaigns/import": "Kampagnen importieren",
  "/campaigns": "Kampagnen",
  "/campaigns/new": "Neue Kampagne",
  "/automations": "Kampagnen",
  "/automations/new": "Neue Kampagne",
  "/logs": "Nachrichtenprotokoll",
  "/contacts": "Kontakte",
  "/settings": "Einstellungen",
  "/diagnostics": "Diagnose",
  "/onboarding": "Einrichtung",
  "/help": "Hilfe",
  "/integrations": "API und MCP",
  "/admin": "Administration",
  "/admin/usage": "Nutzung",
  "/admin/users": "Benutzer",
};

function titleForPath(pathname: string): string {
  if (pageTitles[pathname]) return pageTitles[pathname];
  if (pathname.endsWith("/edit") && pathname.startsWith("/campaigns/")) return "Kampagne bearbeiten";
  if (pathname.startsWith("/campaigns/")) return "Kampagnendetails";
  if (pathname.startsWith("/admin/")) return "Administration";
  return "PassivReply";
}

interface TopBarProps {
  onMenuClick: () => void;
  instagramUsername: string | null;
  instagramAccountCount: number;
}

export default function TopBar({
  onMenuClick,
  instagramUsername,
  instagramAccountCount,
}: TopBarProps) {
  const { t } = useI18n();
  const pathname = usePathname();
  const title = titleForPath(pathname);

  return (
    <header
      className="sticky top-0 z-30 flex items-center justify-between gap-3 px-4 lg:px-8 border-b border-border bg-background"
      style={{
        height: "calc(4rem + env(safe-area-inset-top))",
        paddingTop: "env(safe-area-inset-top)",
      }}
    >
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        <button
          onClick={onMenuClick}
          className="lg:hidden shrink-0 px-2.5 py-1.5 rounded border border-border text-sm text-muted hover:text-foreground"
          aria-label={t("Toggle sidebar")}
        >
          {t("Menu")}
        </button>
        <h1 className="text-sm font-semibold leading-tight sm:text-lg">{title}</h1>
      </div>

      <div className="flex min-w-0 shrink-0 items-center gap-2">
        <SimulationToggle />
        {instagramAccountCount > 0 ? (
          <p className="hidden max-w-[7rem] truncate text-sm text-muted sm:block sm:max-w-[12rem]">
            {instagramAccountCount > 1
              ? t("{count} accounts", { count: instagramAccountCount })
              : `@${instagramUsername}`}
          </p>
        ) : (
          <a
            href="/api/instagram/connect"
            className="shrink-0 whitespace-nowrap text-sm font-medium px-3 py-1.5 rounded bg-accent text-white hover:bg-accent-hover"
          >
            <span className="sm:hidden">{t("Connect")}</span>
            <span className="hidden sm:inline">{t("Connect Instagram")}</span>
          </a>
        )}
      </div>
    </header>
  );
}

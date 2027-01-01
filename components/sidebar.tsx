"use client";

/**
 * Sidebar Navigation
 *
 * Text-only nav with active state and workspace section.
 */

import LanguageSwitcher from "@/components/language-switcher";
import WorkspaceSwitcher, { type WorkspaceOption } from "@/components/workspace-switcher";
import { signOutToLogin } from "@/lib/auth-sign-out";
import { useI18n } from "@/lib/i18n/provider";
import Link from "next/link";
import Image from "next/image";
import { zernioLink } from "@/lib/zernio-links";
import { usePathname } from "next/navigation";

const navItems = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Overview", href: "/overview" },
  { label: "Inbox", href: "/inbox" },
  { label: "Campaigns", href: "/campaigns" },
  { label: "DM Logs", href: "/logs" },
  { label: "Contacts", href: "/contacts" },
  { label: "Setup", href: "/onboarding" },
  { label: "Help", href: "/help" },
  { label: "Administration", href: "/admin" },
  { label: "Settings", href: "/settings" },
  { label: "API & MCP", href: "/integrations" },
  { label: "Diagnostics", href: "/diagnostics" },
] as const;

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceName: string;
  workspaces: WorkspaceOption[];
  activeWorkspaceId: string;
  canCreateWorkspace: boolean;
  isPlatformAdmin: boolean;
}

export default function Sidebar({
  isOpen,
  onClose,
  workspaceName,
  workspaces,
  activeWorkspaceId,
  canCreateWorkspace,
  isPlatformAdmin,
}: SidebarProps) {
  const { t } = useI18n();
  const pathname = usePathname();

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`
          fixed top-0 left-0 z-50 h-dvh w-64 max-w-[85vw] shrink-0 bg-surface border-r border-border flex flex-col
          transition-transform duration-200 ease-out
          lg:h-full lg:translate-x-0 lg:static lg:z-auto
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {/* Same reason as the top bar: the drawer is full height, so the
            wordmark would otherwise land under the status bar. */}
        <div
          className="px-6 py-5 border-b border-border"
          style={{ paddingTop: "calc(1.25rem + env(safe-area-inset-top))" }}
        >
          <Link href="/dashboard" className="text-base font-semibold">
            PassivReply
          </Link>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={isActive ? "page" : undefined}
                className={`
                  block px-3 py-2.5 rounded text-sm
                  ${
                    isActive
                      ? "bg-surface-hover text-foreground font-medium"
                      : "text-muted hover:text-foreground hover:bg-surface-hover"
                  }
                `}
              >
                {t(item.label)}
              </Link>
            );
          })}
          {isPlatformAdmin && (
            <>
              <Link
                href="/admin/usage"
                onClick={onClose}
                aria-current={pathname === "/admin/usage" ? "page" : undefined}
                className={`block px-3 py-2.5 rounded text-sm ${
                  pathname === "/admin/usage"
                    ? "bg-[#D4AF37] font-medium text-[#1A1A1A]"
                    : "text-[#D4AF37] hover:bg-surface-hover"
                }`}
              >
                Nutzung
              </Link>
              <Link
                href="/admin/users"
                onClick={onClose}
                aria-current={pathname === "/admin/users" ? "page" : undefined}
                className={`block px-3 py-2.5 rounded text-sm ${
                  pathname === "/admin/users"
                    ? "bg-[#D4AF37] font-medium text-[#1A1A1A]"
                    : "text-[#D4AF37] hover:bg-surface-hover"
                }`}
              >
                Benutzer
              </Link>
            </>
          )}
        </nav>

        <div
          className="px-5 pt-4 border-t border-border"
          style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
        >
          <WorkspaceSwitcher
            workspaces={workspaces.length > 0 ? workspaces : [{ id: activeWorkspaceId, name: workspaceName, role: "OWNER" }]}
            activeWorkspaceId={activeWorkspaceId}
            canCreate={canCreateWorkspace}
          />
          <div className="mb-4"><LanguageSwitcher /></div>
          <p className="text-xs text-muted">{t("Self-hosted")}</p>
          <a
            href={zernioLink({ placement: "sidebar" })}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="mt-4 flex items-center gap-3 text-xs text-muted hover:text-foreground"
          >
            <span>{t("Supported by")}</span>
            <Image
              src="/brand/zernio-primary.svg"
              alt="Zernio"
              width={64}
              height={20}
              className="m-2"
            />
          </a>
          <form action={signOutToLogin} className="mt-4">
            <button
              type="submit"
              className="w-full rounded border border-[#D4AF37] bg-[#1A1A1A] px-3 py-2.5 text-sm font-medium text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#1A1A1A]"
            >
              Abmelden
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}

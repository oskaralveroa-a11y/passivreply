"use client";

import { useState } from "react";
import Sidebar from "@/components/sidebar";
import SimulationBanner from "@/components/simulation-banner";
import { SimulationStateProvider } from "@/components/simulation-state";
import type { WorkspaceOption } from "@/components/workspace-switcher";
import TopBar from "@/components/top-bar";

interface DashboardShellProps {
  children: React.ReactNode;
  workspaceName: string;
  activeWorkspaceId: string;
  workspaces: WorkspaceOption[];
  canCreateWorkspace: boolean;
  isPlatformAdmin: boolean;
  instagramUsername: string | null;
  instagramAccountCount: number;
  simulationMode: boolean;
  canManageSimulation: boolean;
  simulationLocked: boolean;
}

export default function DashboardShell({
  children,
  workspaceName,
  activeWorkspaceId,
  workspaces,
  canCreateWorkspace,
  isPlatformAdmin,
  instagramUsername,
  instagramAccountCount,
  simulationMode,
  canManageSimulation,
  simulationLocked,
}: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    // h-dvh, not h-screen: on mobile browsers the URL bar eats into 100vh, which
    // would push the composer and pagination controls below the fold.
    <SimulationStateProvider
      workspaceId={activeWorkspaceId}
      initialEnabled={simulationMode}
      initialCanManage={canManageSimulation}
      initialLocked={simulationLocked}
    >
    <div className="flex h-dvh overflow-hidden bg-background">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        workspaceName={workspaceName}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        canCreateWorkspace={canCreateWorkspace}
        isPlatformAdmin={isPlatformAdmin}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          onMenuClick={() => setSidebarOpen(true)}
          instagramUsername={instagramUsername}
          instagramAccountCount={instagramAccountCount}
        />

        {/* overflow-x-hidden: enabling vertical scrolling makes the browser
            allow horizontal scrolling too, which lets a wide child drag the
            whole page sideways on a phone. */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden">
          <div className="px-4 lg:px-8 py-5 sm:py-6 max-w-7xl mx-auto space-y-4">
            <SimulationBanner />
            {children}
          </div>
        </main>
      </div>
    </div>
    </SimulationStateProvider>
  );
}

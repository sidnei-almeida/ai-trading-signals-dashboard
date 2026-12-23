"use client";

import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppTopbar } from "@/components/layout/app-topbar";
import { BootScreen } from "@/components/boot/BootScreen";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useDashboardBootstrap } from "@/hooks/use-dashboard-bootstrap";
import { useDashboardBoot } from "@/hooks/use-dashboard-boot";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { isReady } = useDashboardBoot();
  useDashboardBootstrap();

  if (!isReady) {
    return <BootScreen />;
  }

  return (
    <div className="dashboard-app flex h-screen overflow-hidden text-zinc-100">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppTopbar />
        {/* scroll-pt matches main's padding, so a page change lands at the very top.
            The column lets a short page grow to the bottom of the window. */}
        <ScrollArea
          orientation="both"
          className="min-h-0 flex-1"
          viewportClassName="scroll-pt-5 [&>div]:flex! [&>div]:min-h-full [&>div]:flex-col"
        >
          <main className="flex grow flex-col p-5">{children}</main>
        </ScrollArea>
      </div>
    </div>
  );
}

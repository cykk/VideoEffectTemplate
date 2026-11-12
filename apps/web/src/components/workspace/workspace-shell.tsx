"use client";

import { useState } from "react";
import type {
  HeaderDictionary,
  Locale,
  ToolsSidebarDictionary,
  WorkspaceChromeHeaderDictionary,
  WorkspaceNavDictionary,
} from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useLocale } from "@/hooks";
import { WorkspaceChromeHeader } from "./workspace-chrome-header";
import { WorkspaceSidebarChrome } from "./workspace-sidebar-chrome";

interface WorkspaceShellProps {
  children: React.ReactNode;
  locale: Locale;
  headerDictionary: HeaderDictionary;
  navDictionary: WorkspaceNavDictionary;
  chromeHeaderDictionary: WorkspaceChromeHeaderDictionary;
  sidebarDictionary: ToolsSidebarDictionary;
}

export function WorkspaceShell({
  children,
  locale,
  headerDictionary,
  navDictionary,
  chromeHeaderDictionary,
  sidebarDictionary,
}: WorkspaceShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { dictionary: fullDictionary } = useLocale();
  const brand = fullDictionary.component.layout.header.brand.identity;

  return (
    <div className="workspace-theme flex h-[100dvh] flex-row overflow-hidden bg-workspace text-neutral-50">
      <div className="relative hidden h-full shrink-0 border-r border-studio-border/40 md:flex">
        <WorkspaceSidebarChrome
          locale={locale}
          dictionary={navDictionary}
          sidebarDictionary={sidebarDictionary}
          brandName={brand.primary_name}
          homeAriaLabel={brand.home_aria_label}
          mode="desktop"
        />
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <WorkspaceChromeHeader
          locale={locale}
          headerDictionary={headerDictionary}
          chromeDictionary={chromeHeaderDictionary}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />
        <main className="min-h-0 flex-1 overflow-hidden bg-workspace">{children}</main>
      </div>

      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent
          side="left"
          className={cn(
            "w-[min(280px,100vw)] border-studio-border bg-sidebar p-0 text-neutral-50",
            "workspace-theme",
          )}
        >
          <SheetTitle className="sr-only">{navDictionary.home}</SheetTitle>
          <WorkspaceSidebarChrome
            locale={locale}
            dictionary={navDictionary}
            sidebarDictionary={sidebarDictionary}
            brandName={brand.primary_name}
            homeAriaLabel={brand.home_aria_label}
            className="w-full border-0 shadow-none"
            mode="mobile"
            onNavigate={() => setMobileNavOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}

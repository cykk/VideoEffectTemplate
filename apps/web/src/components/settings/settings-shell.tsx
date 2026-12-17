"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SettingsSidebar } from "@/components/settings/settings-sidebar";
import { WorkspaceHeader } from "@/components/layout/workspace-header";
import type { Locale } from "@markless/shared/src/i18n/types";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";
import { useLocale } from "@/hooks";

interface SettingsShellProps {
  children: React.ReactNode;
  locale: Locale;
}

export function SettingsShell({ children, locale }: SettingsShellProps) {
  const router = useRouter();
  const { dictionary } = useLocale();
  const { data: bootstrap, loading, isFetched } = useUserBootstrap();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (loading || !isFetched || !bootstrap) {
      return;
    }

    if (!bootstrap.authenticated) {
      router.replace(locale === "en" ? "/login" : `/${locale}/login`);
    }
  }, [bootstrap, isFetched, loading, locale, router]);

  if (loading || !isFetched || !bootstrap?.authenticated) {
    return <div className="min-h-screen bg-studio-black" />;
  }

  return (
    <div className="workspace-theme flex h-[100dvh] flex-col overflow-hidden bg-studio-black text-neutral-50">
      <WorkspaceHeader
        locale={locale}
        headerDictionary={dictionary.header}
        onOpenMobileNav={() => setMobileNavOpen(true)}
        upgradeEntrySurface="settings_product_top_bar_credits"
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <SettingsSidebar
          locale={locale}
          mobileOpen={mobileNavOpen}
          onMobileOpenChange={setMobileNavOpen}
        />
        <main className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-thin scrollbar-thumb-neutral-800 scrollbar-track-transparent">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
        </main>
      </div>
    </div>
  );
}

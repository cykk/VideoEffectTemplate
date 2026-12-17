"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, CreditCard, User } from "lucide-react";
import type { Locale } from "@markless/shared/src/i18n/types";
import { getDictionary, defaultLocale } from "@markless/shared/src/i18n";
import { buildWorkspacePath } from "@/lib/workspace/paths";
import { cn } from "@markless/shared/src/lib/utils";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

interface SettingsSidebarProps {
  locale: Locale;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
}

type SidebarMenuItem = {
  id: string;
  label: string;
  icon: typeof CreditCard | typeof User;
  href: string;
  exactMatch: boolean;
};

function useSettingsNav(locale: Locale) {
  const dictionary = getDictionary(locale);
  const labels = dictionary.component.membership.sidebar;
  const prefix = locale === defaultLocale ? "" : `/${locale}`;
  const settingsPrefix = `${prefix}/settings`;

  const menuItems: SidebarMenuItem[] = [
    {
      id: "billing",
      label: dictionary.header.userMenu.billing,
      icon: CreditCard,
      href: `${settingsPrefix}/billing`,
      exactMatch: true,
    },
    {
      id: "account",
      label: dictionary.header.userMenu.account,
      icon: User,
      href: `${settingsPrefix}/account`,
      exactMatch: false,
    },
  ];

  return { labels, menuItems };
}

function SettingsNavLinks({
  locale,
  menuItems,
  labels,
  pathname,
  onNavigate,
  className,
}: {
  locale: Locale;
  menuItems: SidebarMenuItem[];
  labels: ReturnType<typeof useSettingsNav>["labels"];
  pathname: string | null;
  onNavigate?: () => void;
  className?: string;
}) {
  const isActive = (item: SidebarMenuItem) => {
    if (item.exactMatch) {
      return pathname === item.href;
    }
    return pathname === item.href || pathname?.startsWith(`${item.href}/`);
  };

  return (
    <nav className={cn("flex flex-col px-3 py-4 lg:py-6", className)}>
      <div className="mb-6 px-4">
        <Link
          href={buildWorkspacePath("/", locale)}
          onClick={onNavigate}
          className="flex items-center gap-2 text-sm font-medium text-neutral-400 transition-colors hover:text-neutral-100"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          <span>{labels.actions.back_to_workspace}</span>
        </Link>
      </div>
      <div className="mb-2 px-4 text-xs font-semibold uppercase tracking-wider text-neutral-400">
        {labels.navigation.settings_title}
      </div>
      {menuItems.map((item) => {
        const Icon = item.icon;
        const active = isActive(item);

        return (
          <Link
            key={item.id}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex min-h-[44px] touch-manipulation items-center gap-3 rounded-lg px-4 py-3 text-base font-medium transition-colors",
              active
                ? "bg-indigo-500/10 text-indigo-400"
                : "text-neutral-300 hover:bg-studio-elevated",
            )}
          >
            <Icon className="h-5 w-5 shrink-0" aria-hidden />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function SettingsSidebar({
  locale,
  mobileOpen,
  onMobileOpenChange,
}: SettingsSidebarProps) {
  const pathname = usePathname();
  const { labels, menuItems } = useSettingsNav(locale);

  return (
    <>
      <aside className="hidden h-full w-64 shrink-0 overflow-y-auto border-r border-studio-border bg-studio-card lg:flex lg:flex-col">
        <SettingsNavLinks
          locale={locale}
          menuItems={menuItems}
          labels={labels}
          pathname={pathname}
        />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <SheetContent
          side="left"
          className={cn(
            "w-[min(280px,100vw)] border-studio-border bg-studio-card p-0 text-neutral-50",
            "workspace-theme",
          )}
        >
          <SheetTitle className="sr-only">{labels.mobile.title}</SheetTitle>
          <SettingsNavLinks
            locale={locale}
            menuItems={menuItems}
            labels={labels}
            pathname={pathname}
            onNavigate={() => onMobileOpenChange(false)}
            className="h-full overflow-y-auto"
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
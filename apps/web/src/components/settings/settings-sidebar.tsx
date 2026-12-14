"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  CreditCard,
  Repeat,
  User,
  Menu,
  X,
} from "lucide-react";
import type { Locale } from "@markless/shared/src/i18n/types";
import { getDictionary, defaultLocale } from "@markless/shared/src/i18n";
import { buildDashboardPath } from "@/lib/dashboard/paths";

interface SettingsSidebarProps {
  locale: Locale;
}

type SidebarMenuItem = {
  id: string;
  label: string;
  icon: typeof CreditCard;
  href: string;
  exactMatch: boolean;
};

export function SettingsSidebar({ locale }: SettingsSidebarProps) {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const dictionary = getDictionary(locale);
  const labels = dictionary.component.membership.sidebar; // We reuse some generic labels like mobile menu actions
  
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
      id: "subscription",
      label: dictionary.header.userMenu.subscription,
      icon: Repeat,
      href: `${settingsPrefix}/subscription`,
      exactMatch: false,
    },
    {
      id: "account",
      label: dictionary.header.userMenu.account,
      icon: User,
      href: `${settingsPrefix}/account`,
      exactMatch: false,
    },
  ];

  const isActive = (item: SidebarMenuItem) => {
    if (item.exactMatch) {
      return pathname === item.href;
    }
    return pathname === item.href || pathname?.startsWith(`${item.href}/`);
  };

  const renderMenuItems = () => (
    <>
      <div className="mb-6 px-4">
        <Link
          href={buildDashboardPath(locale)}
          className="flex items-center gap-2 text-sm font-medium text-neutral-400 transition-colors hover:text-neutral-100"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{labels.actions.back_to_dashboard}</span>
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
            onClick={() => setIsMobileMenuOpen(false)}
            className={`flex min-h-[44px] touch-manipulation items-center gap-3 rounded-lg px-4 py-3 text-base font-medium transition-colors ${
              active
                ? "bg-indigo-500/10 text-indigo-400"
                : "text-neutral-300 hover:bg-elevated"
            }`}
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </>
  );

  return (
    <>
      <div className="fixed left-0 right-0 top-0 z-40 border-b border-border bg-card lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="text-lg font-semibold text-foreground">
            {labels.mobile.title}
          </div>
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="flex min-h-[44px] min-w-[44px] touch-manipulation items-center justify-center rounded-lg p-2 text-neutral-400 hover:bg-elevated"
            aria-label={isMobileMenuOpen ? labels.actions.close_menu : labels.actions.open_menu}
          >
            {isMobileMenuOpen ? (
              <X className="h-6 w-6" />
            ) : (
              <Menu className="h-6 w-6" />
            )}
          </button>
        </div>
      </div>

      {isMobileMenuOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      ) : null}

      <aside
        className={`fixed left-0 top-0 z-50 h-screen w-64 border-r border-border bg-card transition-transform duration-300 lg:sticky lg:z-0 lg:translate-x-0 ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col">
          <div className="h-[60px] lg:hidden" />
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4 lg:py-6">
            {renderMenuItems()}
          </nav>
        </div>
      </aside>
    </>
  );
}


"use client";

import { CreditDisplay } from "@/components/header/credit-display";
import { NotificationCenter } from "@/components/header/notification-center";
import { UserMenu } from "@/components/layout/user-menu";
import type { HeaderDictionary, Locale } from "@markless/shared/src/i18n/types";

interface ProductHeaderActionsProps {
  locale: Locale;
  dictionary: HeaderDictionary;
  credits?: number;
  isAdmin?: boolean;
  user?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  } | null;
  /** 默认展示通知中心；设为 false 可关闭（如精简嵌入场景） */
  showNotifications?: boolean;
  onRequestPricing?: () => void;
  upgradeEntrySurface?: string;
}

export function ProductHeaderActions({
  locale,
  dictionary,
  credits = 0,
  isAdmin = false,
  user,
  showNotifications = true,
  onRequestPricing,
  upgradeEntrySurface,
}: ProductHeaderActionsProps) {
  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <CreditDisplay
        credits={credits}
        locale={locale}
        onRequestPricing={onRequestPricing}
        upgradeEntrySurface={upgradeEntrySurface}
      />
      <div className="flex items-center gap-0.5">
        {showNotifications ? <NotificationCenter /> : null}
        <UserMenu dictionary={dictionary} locale={locale} isAdmin={isAdmin} user={user} />
      </div>
    </div>
  );
}
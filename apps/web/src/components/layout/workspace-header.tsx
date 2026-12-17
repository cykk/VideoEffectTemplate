"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import type { HeaderDictionary, Locale } from "@markless/shared/src/i18n/types";
import { AuthButtons } from "@/components/header/auth-buttons";
import { ProductHeaderActions } from "@/components/header/product-header-actions";
import { LogoMark } from "@/components/ui/logo";
import { AuthModal } from "@/components/tools/auth-modal";
import { useAuthAction } from "@/hooks/use-auth-action";
import { useLocale } from "@/hooks";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";
import { buildWorkspacePath } from "@/lib/workspace/paths";
import { AppUpgradeDialog } from "@/components/pricing/app-upgrade-dialog";

interface WorkspaceHeaderProps {
  locale: Locale;
  headerDictionary: HeaderDictionary;
  onOpenMobileNav?: () => void;
  /** 默认 true；产品顶栏展示通知中心 */
  showNotifications?: boolean;
  upgradeEntrySurface?: string;
}

export function WorkspaceHeader({
  locale,
  headerDictionary,
  onOpenMobileNav,
  showNotifications = true,
  upgradeEntrySurface = "product_top_bar_credits",
}: WorkspaceHeaderProps) {
  const { dictionary: fullDictionary } = useLocale();
  const { data: bootstrap, loading } = useUserBootstrap();
  const { showAuthModal, authMode, openLogin, openSignUp, closeAuth, setAuthMode } = useAuthAction();
  const [pricingOpen, setPricingOpen] = useState(false);
  const homeHref = buildWorkspacePath("/", locale);
  const brand = fullDictionary.component.layout.header.brand.identity;
  const credits = bootstrap?.credits ?? 0;

  return (
    <>
      <header className="z-40 shrink-0 border-b border-studio-border bg-studio-dark/95 backdrop-blur-md">
        <div className="flex h-16 items-center gap-3 px-3 sm:px-4 lg:px-6">
          <button
            type="button"
            className="flex size-10 cursor-pointer items-center justify-center rounded-xl text-neutral-400 hover:bg-indigo-500/10 hover:text-indigo-400 md:hidden"
            onClick={onOpenMobileNav}
            aria-label={fullDictionary.component.layout.header.actions.toggle_menu}
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>

          <Link
            href={homeHref}
            className="flex shrink-0 items-center md:hidden"
            aria-label={brand.home_aria_label}
          >
            <LogoMark className="size-7 text-indigo-400" />
          </Link>

          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            {!loading && bootstrap?.authenticated ? (
              <ProductHeaderActions
                locale={locale}
                dictionary={headerDictionary}
                credits={credits}
                isAdmin={bootstrap.isAdmin}
                user={bootstrap.user}
                showNotifications={showNotifications}
                onRequestPricing={() => setPricingOpen(true)}
                upgradeEntrySurface={upgradeEntrySurface}
              />
            ) : !loading ? (
              <AuthButtons
                loginText={headerDictionary.login}
                signUpText={headerDictionary.signup}
                onLoginClick={() => openLogin("go_workspace", homeHref)}
                onSignUpClick={() => openSignUp("go_workspace", homeHref)}
                variant="dark"
              />
            ) : (
              <span className="inline-block h-9 w-24 rounded-lg bg-studio-elevated" aria-hidden="true" />
            )}
          </div>
        </div>
      </header>

      <AuthModal
        open={showAuthModal}
        onOpenChange={closeAuth}
        mode={authMode}
        onModeChange={setAuthMode}
        dictionary={fullDictionary.tools.authModal}
      />
      <AppUpgradeDialog
        open={pricingOpen}
        onOpenChange={setPricingOpen}
        entrySurface={upgradeEntrySurface}
      />
    </>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, Zap } from "lucide-react";
import type { HeaderDictionary, Locale, WorkspaceChromeHeaderDictionary } from "@markless/shared/src/i18n/types";
import { AuthButtons } from "@/components/header/auth-buttons";
import { LogoMark } from "@/components/ui/logo";
import { AuthModal } from "@/components/tools/auth-modal";
import { UserMenu } from "@/components/layout/user-menu";
import { useAuthAction } from "@/hooks/use-auth-action";
import { useLocale } from "@/hooks";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";
import { formatAppNumber } from "@/lib/formatters";
import { buildWorkspacePath } from "@/lib/workspace/paths";
import { AppUpgradeDialog } from "@/components/pricing/app-upgrade-dialog";

interface WorkspaceChromeHeaderProps {
  locale: Locale;
  headerDictionary: HeaderDictionary;
  chromeDictionary: WorkspaceChromeHeaderDictionary;
  onOpenMobileNav?: () => void;
}

export function WorkspaceChromeHeader({
  locale,
  headerDictionary,
  chromeDictionary,
  onOpenMobileNav,
}: WorkspaceChromeHeaderProps) {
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
              <>
                <button
                  type="button"
                  onClick={() => setPricingOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-platform-cta px-3 py-1.5 text-sm font-semibold text-platform-cta-foreground transition-colors hover:bg-platform-cta-hover"
                  title={fullDictionary.pages.membership.page.header.manageCreditsTitle}
                >
                  <Zap className="size-4 fill-white/20" aria-hidden="true" />
                  <span className="tabular-nums">{formatAppNumber(credits, locale)}</span>
                </button>
                <TopUpButton
                  label={chromeDictionary.topUp}
                  promo={chromeDictionary.topUpPromo}
                  onClick={() => setPricingOpen(true)}
                />
                <UserMenu
                  dictionary={headerDictionary}
                  locale={locale}
                  isAdmin={bootstrap.isAdmin}
                  user={bootstrap.user}
                />
              </>
            ) : !loading ? (
              <AuthButtons
                loginText={headerDictionary.login}
                signUpText={headerDictionary.signup}
                onLoginClick={() => openLogin("go_dashboard", homeHref)}
                onSignUpClick={() => openSignUp("go_dashboard", homeHref)}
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
      <AppUpgradeDialog open={pricingOpen} onOpenChange={setPricingOpen} entrySurface="workspace_chrome_header" />
    </>
  );
}

function TopUpButton({ label, promo, onClick }: { label: string; promo: string; onClick: () => void }) {
  return (
    <div className="relative hidden sm:block">
      <span className="absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-md bg-pink-500 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white shadow-sm">
        {promo}
      </span>
      <button
        type="button"
        onClick={onClick}
        className="cursor-pointer rounded-full bg-platform-cta px-4 py-2 text-sm font-semibold text-platform-cta-foreground shadow-md transition-colors hover:bg-platform-cta-hover"
      >
        {label}
      </button>
    </div>
  );
}

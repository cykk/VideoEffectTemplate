"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { AuthButtons } from "@/components/header/auth-buttons";
import { HeaderLogo } from "@/components/header/header-logo";
import { AuthModal } from "@/components/tools/auth-modal";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/hooks";
import { buildWorkspaceHomeUrl, useAuthAction } from "@/hooks/use-auth-action";
import { BLOG_NAV_ENABLED } from "@/lib/blog/constants";

interface HeaderUser {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export function MarketingHeader({
  loading = false,
  authenticated = false,
}: {
  loading?: boolean;
  authenticated?: boolean;
  user?: HeaderUser | null;
  isAdmin?: boolean;
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { locale, dictionary } = useLocale();
  const {
    showAuthModal,
    authMode,
    openLogin,
    openSignUp,
    closeAuth,
    setAuthMode,
  } = useAuthAction();
  const headerLabels = dictionary.component.layout.header;
  const brandIdentity = headerLabels.brand.identity;
  const workspaceHomeUrl = buildWorkspaceHomeUrl(locale);
  const handleMarketingLogin = useCallback(() => {
    openLogin("go_workspace", workspaceHomeUrl);
  }, [workspaceHomeUrl, openLogin]);
  const handleMarketingSignUp = useCallback(() => {
    openSignUp("go_workspace", workspaceHomeUrl);
  }, [workspaceHomeUrl, openSignUp]);
  const marketingHomeUrl = locale === "en" ? "/" : `/${locale}`;
  const pricingHref = locale === "en" ? "/pricing" : `/${locale}/pricing`;
  const blogHref = locale === "en" ? "/blog" : `/${locale}/blog`;
  const marketingNavLinkClassName =
    "cursor-pointer rounded-lg px-3 py-2 text-sm font-medium text-foreground/80 transition-all duration-200 hover:bg-primary/5 hover:text-primary";
  const signUpText = dictionary.header.signup;

  useEffect(() => {
    if (!loading && authenticated && showAuthModal) {
      closeAuth(false);
    }
  }, [authenticated, closeAuth, loading, showAuthModal]);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/50 bg-card px-4 sm:px-6 lg:px-8 xl:px-10 2xl:px-12">
      <div className="relative mx-auto flex h-16 max-w-[1440px] items-center">
        <HeaderLogo
          locale={locale}
          href={marketingHomeUrl}
          variant="dark"
          textSize="md"
          hideTextOnMobile={false}
          brandName={brandIdentity.primary_name}
          supportLabel={brandIdentity.support_label}
          homeAriaLabel={brandIdentity.home_aria_label}
        />

        <nav className="ml-12 hidden items-center gap-1 lg:flex">
          <Link href={pricingHref} className={marketingNavLinkClassName}>
            {dictionary.header.pricing}
          </Link>
          {BLOG_NAV_ENABLED ? (
            <Link href={blogHref} className={marketingNavLinkClassName}>
              {dictionary.header.blog}
            </Link>
          ) : null}
        </nav>

        <div className="ml-auto hidden shrink-0 items-center gap-2 md:flex">
          {loading ? (
            <div className="h-9 w-36 animate-pulse rounded-full bg-muted" />
          ) : authenticated ? (
            <Button asChild className="bg-cta text-cta-foreground hover:bg-cta-hover">
              <Link href={workspaceHomeUrl}>{dictionary.header.workspace}</Link>
            </Button>
          ) : (
            <AuthButtons
              loginText={dictionary.header.login}
              signUpText={signUpText}
              onLoginClick={handleMarketingLogin}
              onSignUpClick={handleMarketingSignUp}
              variant="dark"
            />
          )}
        </div>

        <Button
          variant="ghost"
          size="icon-lg"
          className="ml-auto md:hidden"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          aria-label={headerLabels.actions.toggle_menu}
        >
          {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {isMenuOpen ? (
        <div className="border-t border-border bg-card md:hidden">
          <div className="space-y-1 px-4 py-6">
            <Link
              href={pricingHref}
              className={`block ${marketingNavLinkClassName}`}
              onClick={() => setIsMenuOpen(false)}
            >
              {dictionary.header.pricing}
            </Link>
            {BLOG_NAV_ENABLED ? (
              <Link
                href={blogHref}
                className={`block ${marketingNavLinkClassName}`}
                onClick={() => setIsMenuOpen(false)}
              >
                {dictionary.header.blog}
              </Link>
            ) : null}

            <div className="space-y-3 border-t border-border pt-4">
              {loading ? (
                <div className="h-10 animate-pulse rounded-lg bg-muted" />
              ) : authenticated ? (
                <Button asChild className="w-full bg-cta text-cta-foreground hover:bg-cta-hover">
                  <Link href={workspaceHomeUrl} onClick={() => setIsMenuOpen(false)}>
                    {dictionary.header.workspace}
                  </Link>
                </Button>
              ) : (
                <AuthButtons
                  loginText={dictionary.header.login}
                  signUpText={signUpText}
                  onLoginClick={() => {
                    setIsMenuOpen(false);
                    handleMarketingLogin();
                  }}
                  onSignUpClick={() => {
                    setIsMenuOpen(false);
                    handleMarketingSignUp();
                  }}
                  layout="vertical"
                  variant="dark"
                />
              )}
            </div>
          </div>
        </div>
      ) : null}

      <AuthModal
        open={showAuthModal}
        onOpenChange={closeAuth}
        mode={authMode}
        onModeChange={setAuthMode}
        locale={locale}
        dictionary={dictionary.tools.authModal}
      />
    </header>
  );
}
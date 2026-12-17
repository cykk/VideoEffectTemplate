"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePublicBrand } from "@/components/providers/public-brand-provider";
import type { HeaderDictionary, Locale } from "@markless/shared/src/i18n/types";
import { defaultLocale } from "@markless/shared/src/i18n";
import { useSignOut } from "@/hooks/use-sign-out";

interface UserMenuProps {
  dictionary: HeaderDictionary;
  locale: Locale;
  isAdmin?: boolean;
  user?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  } | null;
}

export function UserMenu({
  dictionary,
  locale,
  isAdmin = false,
  user,
}: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const signOut = useSignOut();
  const { supportEmail } = usePublicBrand();
  const pathname = usePathname();

  if (!user) {
    return null;
  }

  const settingsHref = locale === defaultLocale ? "/settings/billing" : `/${locale}/settings/billing`;
  const settingsPrefix = locale === defaultLocale ? "/settings" : `/${locale}/settings`;
  const isProtectedSettingsPath =
    pathname === "/settings" ||
    pathname.startsWith("/settings/") ||
    pathname === settingsPrefix ||
    pathname.startsWith(`${settingsPrefix}/`);

  const handleSignOut = async () => {
    try {
      await signOut(
        isProtectedSettingsPath
          ? {
              redirectTo: locale === defaultLocale ? "/" : `/${locale}`,
            }
          : undefined
      );
    } catch (error) {
      console.error("[Better Auth] Sign out failed", error);
    }
  };

  const getUserAvatar = () => {
    if (user.image) {
      return (
        <Image
          src={user.image}
          alt={user.name || user.email || user.image}
          width={32}
          height={32}
          className="h-8 w-8 rounded-full object-cover"
        />
      );
    }

    const initials = (user.name || user.email || "U")
      .split(" ")
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary/80">
        <span className="text-sm font-semibold text-white">{initials}</span>
      </div>
    );
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="relative size-9 cursor-pointer rounded-full p-0 hover:bg-muted"
        >
          {getUserAvatar()}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end" forceMount>
        <DropdownMenuItem asChild>
          <Link href={settingsHref} className="cursor-pointer">
            <span>{dictionary.userMenu.billing}</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <Link href={`${settingsPrefix}/account`} className="cursor-pointer">
            <span>{dictionary.userMenu.account}</span>
          </Link>
        </DropdownMenuItem>

        {isAdmin ? (
          <DropdownMenuItem asChild>
            <Link
              href="/admin/"
              className="cursor-pointer"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{dictionary.userMenu.adminMenu}</span>
            </Link>
          </DropdownMenuItem>
        ) : null}

        <DropdownMenuSeparator />

        {supportEmail ? (
          <DropdownMenuItem asChild>
            <a href={`mailto:${supportEmail}`} className="cursor-pointer">
              <span>{dictionary.userMenu.support}</span>
            </a>
          </DropdownMenuItem>
        ) : null}

        <DropdownMenuSeparator />

        <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer">
          <span>{dictionary.userMenu.signOut}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

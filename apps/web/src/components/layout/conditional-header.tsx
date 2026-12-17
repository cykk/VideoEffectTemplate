"use client";

import { usePathname } from "next/navigation";
import { resolveSiteChrome } from "@/config/site-chrome";
import { MarketingHeader } from "./marketing-header";

interface HeaderUser {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export function ConditionalHeader({
  loading = false,
  authenticated = false,
  user = null,
  isAdmin = false,
}: {
  loading?: boolean;
  authenticated?: boolean;
  user?: HeaderUser | null;
  isAdmin?: boolean;
}) {
  const pathname = usePathname();
  const { header } = resolveSiteChrome(pathname);

  if (header === "none") {
    return null;
  }

  return (
    <MarketingHeader
      loading={loading}
      authenticated={authenticated}
      user={user}
      isAdmin={isAdmin}
    />
  );
}
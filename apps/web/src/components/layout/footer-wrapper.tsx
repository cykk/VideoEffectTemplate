"use client";

import { usePathname } from "next/navigation";
import { resolveSiteChrome } from "@/config/site-chrome";
import { Footer } from "./footer";
import { useLocale } from "@/hooks";

export function FooterWrapper() {
  const pathname = usePathname();
  const { locale, dictionary } = useLocale();
  const { showFooter } = resolveSiteChrome(pathname);

  if (!showFooter) {
    return null;
  }

  return (
    <Footer
      dictionary={dictionary.footer}
      brandDictionary={dictionary.component.layout.footer}
      currentLocale={locale}
    />
  );
}
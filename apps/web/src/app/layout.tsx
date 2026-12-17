import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Inter } from "next/font/google";
import { AppShell } from "@/components/layout/app-shell";
import { ClientProviders } from "@/components/providers/client-providers";
import { PublicBrandProvider } from "@/components/providers/public-brand-provider";
import { BRAND_CONFIG } from "@markless/shared/src/lib/config/brand";
import { getDictionary } from "@markless/shared/src/i18n";
import { defaultLocale } from "@markless/shared/src/i18n/types";
import { getMetadataBaseUrl, getMetadataSiteName, buildBrandedMetadataTitle } from "@/lib/metadata";
import { FirstTouchCapture } from "@/components/analytics/first-touch-capture";
import { WORKSPACE_SIDEBAR_BOOT_SCRIPT } from "@/lib/workspace/sidebar-collapsed-preference";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export function generateMetadata(): Metadata {
  const dictionary = getDictionary(defaultLocale);
  const homeMetadata = dictionary.marketing.videoExtendHome.metadata;

  return {
    metadataBase: getMetadataBaseUrl(),
    applicationName: getMetadataSiteName(dictionary),
    title: buildBrandedMetadataTitle(homeMetadata.title, dictionary),
    description: homeMetadata.description,
    openGraph: {
      siteName: getMetadataSiteName(dictionary),
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang={defaultLocale} className={inter.variable} suppressHydrationWarning>
      <head>
        {/* 首帧前还原工作台侧栏折叠态（避免服务端不读 Cookie 后出现展开→折叠闪动） */}
        <script dangerouslySetInnerHTML={{ __html: WORKSPACE_SIDEBAR_BOOT_SCRIPT }} />
      </head>
      <body className="antialiased workspace-theme" suppressHydrationWarning>
        <ClientProviders>
          <Suspense fallback={null}>
            <FirstTouchCapture />
          </Suspense>
          <PublicBrandProvider supportEmail={BRAND_CONFIG.supportEmail} siteDomain={BRAND_CONFIG.siteDomain}>
            <AppShell>{children}</AppShell>
          </PublicBrandProvider>
        </ClientProviders>
      </body>
    </html>
  );
}

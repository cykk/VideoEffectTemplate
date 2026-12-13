import { getDictionary, locales } from "@markless/shared/src/i18n";
import type { Locale } from "@markless/shared/src/i18n/types";
import { WorkspaceHomeClient } from "@/components/workspace/workspace-home-client";
import { notFound } from "next/navigation";

export default async function VideoExtendPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const normalizedLocale = locales.find((item) => item === locale);
  if (!normalizedLocale) notFound();
  return <WorkspaceHomeClient locale={normalizedLocale as Locale} dictionary={getDictionary(normalizedLocale).marketing.videoExtendHome} />;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const normalizedLocale = locales.find((item) => item === locale) ?? locales[0];
  const meta = getDictionary(normalizedLocale).marketing.videoExtendHome.metadata;
  return {
    title: meta.title,
    description: meta.description,
    alternates: { canonical: normalizedLocale === "en" ? "/" : `/${normalizedLocale}` },
    robots: { index: false, follow: true },
  };
}

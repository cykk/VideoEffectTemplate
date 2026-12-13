import { getDictionary, locales } from "@markless/shared/src/i18n";
import type { Locale } from "@markless/shared/src/i18n/types";
import { MusicVideoWorkspace } from "@/components/music-video/music-video-workspace";
import { notFound } from "next/navigation";

export default async function MusicVideoPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const normalizedLocale = locales.find((item) => item === locale);
  if (!normalizedLocale) notFound();
  const dictionary = getDictionary(normalizedLocale);

  return <MusicVideoWorkspace locale={normalizedLocale as Locale} dictionary={dictionary.marketing.musicVideoHome} />;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const normalizedLocale = locales.find((item) => item === locale) ?? locales[0];
  const metadata = getDictionary(normalizedLocale).marketing.musicVideoHome.metadata;
  return {
    title: metadata.title,
    description: metadata.description,
    alternates: { canonical: normalizedLocale === "en" ? "/" : `/${normalizedLocale}` },
    robots: { index: false, follow: true },
  };
}

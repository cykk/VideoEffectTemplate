import { getDictionary, locales } from "@markless/shared/src/i18n";
import { WorkspaceHomeClient } from "@/components/workspace/workspace-home-client";
import type { Locale } from "@markless/shared/src/i18n/types";
import { notFound } from "next/navigation";

export default async function WorkspaceHomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const normalizedLocale = locales.find((item) => item === locale);
  if (!normalizedLocale) notFound();

  const dictionary = getDictionary(normalizedLocale);
  return (
    <WorkspaceHomeClient
      locale={normalizedLocale as Locale}
      dictionary={dictionary.marketing.videoExtendHome}
    />
  );
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const normalizedLocale = locales.find((item) => item === locale) ?? locales[0];
  const dictionary = getDictionary(normalizedLocale);
  const meta = dictionary.marketing.videoExtendHome.metadata;

  return {
    title: meta.title,
    description: meta.description,
    alternates: { canonical: "/" },
    openGraph: { title: meta.title, description: meta.description, type: "website" },
  };
}

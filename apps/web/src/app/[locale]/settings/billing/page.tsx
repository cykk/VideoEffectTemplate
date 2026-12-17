import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, locales, defaultLocale } from "@markless/shared/src/i18n";
import { BillingPageContent } from "@/components/settings/billing-page-content";
import { getWebBaseUrl } from "@markless/shared/src/lib/config/urls";
import { buildMetadataTitle } from "@/lib/metadata";
import type { Locale } from "@markless/shared/src/i18n/types";

type BillingPageProps = { params: Promise<{ locale: string }> };

export default async function BillingPage({ params }: BillingPageProps) {
  const { locale: rawLocale } = await params;
  const locale = locales.find((item) => item === rawLocale);
  if (!locale) notFound();

  return <BillingPageContent locale={locale as Locale} />;
}

export async function generateMetadata({ params }: BillingPageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = locales.find((item) => item === rawLocale) ?? defaultLocale;
  const dictionary = getDictionary(locale);
  const copy = dictionary.pages.membership.page.header;
  const title = buildMetadataTitle(copy.title, dictionary);
  return {
    title,
    description: copy.subtitle,
    alternates: { canonical: `${getWebBaseUrl()}/settings/billing` },
    robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  };
}
import { notFound } from "next/navigation";
import { getDictionary, locales, defaultLocale } from "@markless/shared/src/i18n";
import { buildMetadataTitle, getMetadataSiteName, OG_IMAGE_URL, OG_IMAGE_SIZE } from "@/lib/metadata";
import { getWebBaseUrl } from "@markless/shared/src/lib/config/urls";
import { CookiesPageContent } from "@/components/legal/cookies-page-content";

type CookiesPageProps = { params: Promise<{ locale: string }> };

export default async function LocaleCookiesPage({ params }: CookiesPageProps) {
  const { locale } = await params;
  const normalizedLocale = locales.find((item) => item === locale);
  if (!normalizedLocale) notFound();
  return <CookiesPageContent dictionary={getDictionary(normalizedLocale).pages.cookies} />;
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: CookiesPageProps) {
  const { locale } = await params;
  const dictionary = getDictionary(locales.find((item) => item === locale) ?? defaultLocale);
  const copy = dictionary.pages.cookies;
  const title = buildMetadataTitle(copy.title, dictionary);
  const url = `${getWebBaseUrl()}/cookies`;
  return {
    title: { absolute: title },
    description: copy.description,
    alternates: { canonical: url },
    openGraph: { title, description: copy.description, url, siteName: getMetadataSiteName(dictionary), locale: "en_US", type: "website", images: [{ url: OG_IMAGE_URL, ...OG_IMAGE_SIZE }] },
    twitter: { card: "summary_large_image", title, description: copy.description, images: [OG_IMAGE_URL] },
  };
}

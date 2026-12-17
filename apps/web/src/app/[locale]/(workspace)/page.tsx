import { getDictionary, locales } from "@markless/shared/src/i18n";
import { getWebBaseUrl } from "@markless/shared/src/lib/config/urls";
import { HOME_START_ANCHOR_ID, WorkspaceHomeClient } from "@/components/workspace/workspace-home-client";
import { HomeLandingSections } from "@/components/workspace/home/home-landing-sections";
import type { Locale } from "@markless/shared/src/i18n/types";
import { getMetadataSiteName, OG_IMAGE_URL, OG_IMAGE_SIZE } from "@/lib/metadata";
import { notFound } from "next/navigation";

export default async function WorkspaceHomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const normalizedLocale = locales.find((item) => item === locale);
  if (!normalizedLocale) notFound();

  const dictionary = getDictionary(normalizedLocale);
  const home = dictionary.marketing.videoExtendHome;
  const baseUrl = getWebBaseUrl();

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: home.landing.faq.items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  const webApplicationJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: getMetadataSiteName(dictionary),
    url: baseUrl,
    description: home.metadata.description,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web",
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webApplicationJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <WorkspaceHomeClient
        locale={normalizedLocale as Locale}
        dictionary={home}
        variant="landing"
        startAnchorId={HOME_START_ANCHOR_ID}
        landing={(
          <HomeLandingSections
            locale={normalizedLocale as Locale}
            dictionary={home.landing}
            startAnchorId={HOME_START_ANCHOR_ID}
          />
        )}
      />
    </>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const normalizedLocale = locales.find((item) => item === locale) ?? locales[0];
  const dictionary = getDictionary(normalizedLocale);
  const home = dictionary.marketing.videoExtendHome;
  const meta = home.metadata;

  // 社交媒体标签与页面 H1 / 概要保持一致
  return {
    title: meta.title,
    description: meta.description,
    alternates: { canonical: "/" },
    openGraph: {
      title: home.title,
      description: home.description,
      url: "/",
      type: "website",
      siteName: getMetadataSiteName(dictionary),
      locale: "en_US",
      images: [{ url: OG_IMAGE_URL, ...OG_IMAGE_SIZE }],
    },
    twitter: {
      card: "summary_large_image",
      title: home.title,
      description: home.description,
      images: [OG_IMAGE_URL],
    },
  };
}

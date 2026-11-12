import { getDictionary, locales } from "@markless/shared/src/i18n";
import { getActiveCreditPackages } from "@markless/shared/src/lib/products/config";
import { ImageToVideoWorkspace } from "@/components/image-to-video/workspace/image-to-video-workspace";
import type { Locale } from "@markless/shared/src/i18n/types";
import { notFound } from "next/navigation";

export default async function WorkspaceImageToVideoPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const normalizedLocale = locales.find((item) => item === locale);
  if (!normalizedLocale) notFound();

  const dictionary = getDictionary(normalizedLocale);
  const termsHref = normalizedLocale === "en" ? "/terms" : `/${normalizedLocale}/terms`;
  const packs = getActiveCreditPackages().map((pack) => ({
    id: pack.id,
    credits: pack.credits + pack.bonusCredits,
    price: pack.adjustedPrice,
    currency: pack.currency,
  }));

  return (
    <ImageToVideoWorkspace
      marketingDictionary={dictionary.marketing.imageToVideoHome}
      interfaceDictionary={dictionary.tools.imageToVideo.interface}
      locale={normalizedLocale}
      authDictionary={dictionary.tools.authModal}
      cropDictionary={dictionary.tools.imageCropModal}
      packs={packs}
      termsHref={termsHref}
    />
  );
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const normalizedLocale = locales.find((item) => item === locale) ?? locales[0];
  const dictionary = getDictionary(normalizedLocale);
  const meta = dictionary.marketing.imageToVideoHome.metadata;

  return {
    title: meta.title,
    description: meta.description,
    alternates: {
      canonical: normalizedLocale === "en" ? "/image-to-video" : `/${normalizedLocale}/image-to-video`,
    },
  };
}

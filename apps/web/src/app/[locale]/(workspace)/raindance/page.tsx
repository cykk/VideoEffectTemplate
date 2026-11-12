import { getDictionary, locales } from "@markless/shared/src/i18n";
import { getActiveCreditPackages } from "@markless/shared/src/lib/products/config";
import { RaindanceWorkspace } from "@/components/raindance/workspace/raindance-workspace";
import type { Locale } from "@markless/shared/src/i18n/types";
import { notFound } from "next/navigation";

export default async function WorkspaceRaindancePage({ params }: { params: Promise<{ locale: string }> }) {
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
    <RaindanceWorkspace
      marketingDictionary={dictionary.marketing.raindanceHome}
      interfaceDictionary={dictionary.tools.raindance.interface}
      creationsDictionary={dictionary.tools.workspace.creations}
      authDictionary={dictionary.tools.authModal}
      packs={packs}
      termsHref={termsHref}
    />
  );
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const normalizedLocale = locales.find((item) => item === locale) ?? locales[0];
  const dictionary = getDictionary(normalizedLocale);
  const meta = dictionary.marketing.raindanceHome.metadata;

  return {
    title: meta.title,
    description: meta.description,
    alternates: {
      canonical: normalizedLocale === "en" ? "/raindance" : `/${normalizedLocale}/raindance`,
    },
  };
}

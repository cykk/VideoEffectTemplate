import { redirect } from "next/navigation";
import { defaultLocale, locales } from "@markless/shared/src/i18n";

export default async function BillingHistoryRedirect({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  const locale = locales.find((item) => item === rawLocale) ?? defaultLocale;
  redirect(locale === defaultLocale ? "/settings/billing#billing-history" : `/${locale}/settings/billing#billing-history`);
}

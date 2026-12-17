import { redirect } from "next/navigation";
import { defaultLocale, locales } from "@markless/shared/src/i18n";

export default async function DashboardRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale: rawLocale }, query] = await Promise.all([params, searchParams]);
  const locale = locales.find((item) => item === rawLocale) ?? defaultLocale;
  const destination = locale === defaultLocale ? "/" : `/${locale}`;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) value.forEach((item) => search.append(key, item));
    else if (value) search.set(key, value);
  }
  redirect(search.size ? `${destination}?${search.toString()}` : destination);
}

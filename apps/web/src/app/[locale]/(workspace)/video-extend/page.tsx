import { locales } from "@markless/shared/src/i18n";
import type { Locale } from "@markless/shared/src/i18n/types";
import { buildWorkspacePath } from "@/lib/workspace/paths";
import { notFound, permanentRedirect } from "next/navigation";

/**
 * 视频续写工作台已合并到首页（/）。保留旧地址的永久跳转：
 * 避免与首页形成重复内容，同时保留 `?repromptJob=` 等查询参数。
 */
export default async function VideoExtendPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const normalizedLocale = locales.find((item) => item === locale);
  if (!normalizedLocale) notFound();

  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (Array.isArray(value)) value.forEach((item) => query.append(key, item));
    else if (value !== undefined) query.set(key, value);
  }
  const search = query.toString();
  const target = buildWorkspacePath("/", normalizedLocale as Locale);
  permanentRedirect(search ? `${target}?${search}` : target);
}

import { getDictionary, locales } from "@markless/shared/src/i18n";
import type { Locale } from "@markless/shared/src/i18n/types";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { notFound } from "next/navigation";

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const normalizedLocale = locales.find((item) => item === locale);
  if (!normalizedLocale) notFound();

  const dictionary = getDictionary(normalizedLocale);

  // 注意：这里不要读取 cookies()/headers()，否则整条工作台路由（含首页）会变成动态渲染，无法静态化/缓存。
  // 侧栏折叠态由客户端读取，首帧闪动由 root layout 的内联脚本 + globals.css 处理。
  return (
    <>
      <WorkspaceShell
        locale={normalizedLocale as Locale}
        headerDictionary={dictionary.header}
        navDictionary={dictionary.tools.workspace.nav}
        sidebarDictionary={dictionary.tools.sidebar}
      >
        {children}
      </WorkspaceShell>
    </>
  );
}

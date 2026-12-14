import { getDictionary, locales } from "@markless/shared/src/i18n";
import type { Locale } from "@markless/shared/src/i18n/types";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { FirstTouchCapture } from "@/components/analytics/first-touch-capture";
import {
  WORKSPACE_SIDEBAR_COLLAPSED_COOKIE,
  parseSidebarCollapsedCookie,
} from "@/lib/workspace/sidebar-collapsed-preference";
import { cookies } from "next/headers";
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
  const cookieStore = await cookies();
  const initialSidebarCollapsed = parseSidebarCollapsedCookie(
    cookieStore.get(WORKSPACE_SIDEBAR_COLLAPSED_COOKIE)?.value,
  );

  return (
    <>
      <FirstTouchCapture />
      <WorkspaceShell
        locale={normalizedLocale as Locale}
        initialSidebarCollapsed={initialSidebarCollapsed}
        headerDictionary={dictionary.header}
        navDictionary={dictionary.tools.workspace.nav}
        chromeHeaderDictionary={dictionary.tools.workspace.chrome.header}
        sidebarDictionary={dictionary.tools.sidebar}
      >
        {children}
      </WorkspaceShell>
    </>
  );
}

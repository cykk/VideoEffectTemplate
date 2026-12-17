import type { Metadata } from "next";
import { getDictionary, locales } from "@markless/shared/src/i18n";
import { WorkspaceCreationsPage } from "@/components/workspace/workspace-creations-page";
import type { Locale } from "@markless/shared/src/i18n/types";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  robots: { index: false, follow: true, googleBot: { index: false, follow: true } },
};

export default async function CreationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const normalizedLocale = locales.find((item) => item === locale);
  if (!normalizedLocale) notFound();

  const dictionary = getDictionary(normalizedLocale);

  return (
    <WorkspaceCreationsPage
      locale={normalizedLocale as Locale}
      dictionary={dictionary.tools.workspace.creations}
      studioDictionary={dictionary.tools.workspace.studio}
      cardDictionary={dictionary.tools.imageToVideo.interface.tasksPanel.card}
    />
  );
}

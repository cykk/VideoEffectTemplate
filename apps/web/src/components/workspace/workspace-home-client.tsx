"use client";

import type { Locale, WorkspaceHomeDictionary } from "@markless/shared/src/i18n/types";
import { WorkspaceExplore } from "./workspace-explore";
import { WorkspaceToolsGrid } from "./workspace-tools-grid";

interface WorkspaceHomeClientProps {
  locale: Locale;
  dictionary: WorkspaceHomeDictionary;
  showcaseAlts: string[];
}

export function WorkspaceHomeClient({ locale, dictionary, showcaseAlts }: WorkspaceHomeClientProps) {
  return (
    <div className="h-full overflow-y-auto">
      <WorkspaceHero dictionary={dictionary} />
      <WorkspaceToolsGrid locale={locale} dictionary={dictionary} />
      <WorkspaceExplore dictionary={dictionary.explore} showcaseAlts={showcaseAlts} />
    </div>
  );
}

function WorkspaceHero({ dictionary }: { dictionary: WorkspaceHomeDictionary }) {
  return (
    <header className="px-4 pb-2 pt-6 sm:px-6 sm:pt-8">
      <h1 className="text-brand-warm text-2xl font-semibold sm:text-3xl">{dictionary.hero.title}</h1>
      <p className="mt-1 text-sm text-neutral-400 sm:text-base">{dictionary.hero.subtitle}</p>
    </header>
  );
}

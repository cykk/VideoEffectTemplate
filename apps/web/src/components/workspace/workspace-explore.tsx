"use client";

import type { WorkspaceHomeDictionary } from "@markless/shared/src/i18n/types";
import { ShowcaseCarousel } from "@/components/home/raindance/showcase-carousel";
import { SHOWCASE_ITEMS } from "@/components/home/raindance/showcase-config";

interface WorkspaceExploreProps {
  dictionary: WorkspaceHomeDictionary["explore"];
  showcaseAlts: string[];
}

export function WorkspaceExplore({ dictionary, showcaseAlts }: WorkspaceExploreProps) {
  return (
    <section className="mx-auto w-full max-w-[1400px] px-4 pb-10 sm:px-6" aria-labelledby="workspace-explore-title">
      <h2 id="workspace-explore-title" className="text-xl font-semibold text-neutral-50">
        {dictionary.title}
      </h2>
      <p className="mt-1 text-sm text-neutral-400">{dictionary.description}</p>
      {SHOWCASE_ITEMS.length > 0 ? (
        <div className="mt-5">
          <ShowcaseCarousel items={SHOWCASE_ITEMS} alts={showcaseAlts} />
        </div>
      ) : (
        <p className="mt-6 text-sm text-neutral-400">{dictionary.empty}</p>
      )}
    </section>
  );
}

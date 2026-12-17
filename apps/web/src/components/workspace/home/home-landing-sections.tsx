import { cn } from "@markless/shared/src/lib/utils";
import { LandingFinalCta } from "@/components/marketing/landing-final-cta";
import type { Locale, VideoExtendHomeDictionary } from "@markless/shared/src/i18n/types";
import { HOME_EXAMPLE_MEDIA } from "./home-example-media";

interface HomeLandingSectionsProps {
  locale: Locale;
  dictionary: VideoExtendHomeDictionary["landing"];
  /** 页面顶部锚点 id，用于收尾 CTA 回到工作台 */
  startAnchorId: string;
}

const sectionClassName = "mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 lg:py-16";
/** 与 mp3totextio 营销章节 H2 一致 */
const h2ClassName = "text-3xl font-bold tracking-tight text-neutral-50 sm:text-4xl";
const h3ClassName = "text-lg font-semibold text-neutral-50";
const bodyClassName = "text-base leading-7 text-neutral-400 sm:text-lg";
const leadClassName = "mx-auto mt-3 max-w-2xl text-center text-base leading-7 text-neutral-400 sm:text-lg";
const footnoteClassName = "text-base leading-7 text-neutral-400 sm:text-lg";
const cardClassName = "rounded-2xl border border-white/5 bg-panel p-5";
const listClassName = "mt-3 list-disc space-y-2 pl-5 text-base leading-6 text-neutral-400";
const comparisonTableClassName =
  "w-full min-w-[760px] border-collapse text-left text-base leading-7 sm:text-lg";
const comparisonCellClassName = "px-6 py-4";

function SectionHeader({
  id,
  title,
  description,
  titleClassName,
  descriptionClassName,
}: {
  id: string;
  title: string;
  description?: string;
  titleClassName?: string;
  descriptionClassName?: string;
}) {
  return (
    <header className="text-center">
      <h2 id={id} className={titleClassName ?? h2ClassName}>{title}</h2>
      {description ? (
        <p className={cn(leadClassName, descriptionClassName)}>{description}</p>
      ) : null}
    </header>
  );
}

export function HomeLandingSections({ dictionary, startAnchorId }: HomeLandingSectionsProps) {
  const { useCases, keyFeatures, howItWorks, promptExamples, bestVideos, settings, faq, closing } = dictionary;

  return (
    <div className="border-t border-studio-border/60 bg-workspace">
      {/* 1. Use Cases */}
      <section className={sectionClassName} aria-labelledby="home-use-cases">
        <SectionHeader id="home-use-cases" title={useCases.title} description={useCases.description} />
        <div className="mt-8 space-y-10 sm:mt-10 sm:space-y-14">
          {useCases.items.map((item, index) => {
            const media = HOME_EXAMPLE_MEDIA[index];
            return (
              <article
                key={item.title}
                className="grid items-center gap-5 sm:gap-8 lg:grid-cols-2 lg:gap-12"
              >
                <div className={`space-y-3 sm:space-y-4 ${index % 2 === 1 ? "lg:order-2" : ""}`}>
                  <h3 className="text-xl font-semibold tracking-tight text-neutral-50 sm:text-2xl">
                    {item.title}
                  </h3>
                  <p className={bodyClassName}>
                    {item.description}
                  </p>
                </div>
                <div className={index % 2 === 1 ? "lg:order-1" : ""}>
                  <div className="overflow-hidden rounded-2xl border border-white/10 bg-neutral-950 shadow-lg shadow-black/20">
                    <div className="aspect-video w-full">
                      {media?.src ? (
                        <video
                          src={media.src}
                          poster={media.poster}
                          muted
                          loop
                          playsInline
                          preload="none"
                          controls
                          aria-label={item.videoAlt}
                          className="size-full object-cover"
                        />
                      ) : null}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 2. Key Features */}
      <section className={sectionClassName} aria-labelledby="home-key-features">
        <SectionHeader id="home-key-features" title={keyFeatures.title} description={keyFeatures.description} />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {keyFeatures.items.map((item) => (
            <article key={item.title} className={cardClassName}>
              <h3 className={h3ClassName}>{item.title}</h3>
              <p className={`mt-2 ${bodyClassName}`}>{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 3. How to use */}
      <section className={sectionClassName} aria-labelledby="home-how-it-works">
        <SectionHeader id="home-how-it-works" title={howItWorks.title} description={howItWorks.description} />
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {howItWorks.steps.map((step, index) => (
            <li key={step.title} className={cardClassName}>
              <span className="flex size-8 items-center justify-center rounded-full bg-indigo-500/15 text-sm font-semibold text-indigo-300" aria-hidden="true">
                {index + 1}
              </span>
              <h3 className={`mt-4 ${h3ClassName}`}>{step.title}</h3>
              <p className={`mt-2 ${bodyClassName}`}>{step.description}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* 4. Prompt examples */}
      <section className={sectionClassName} aria-labelledby="home-prompt-examples">
        <SectionHeader id="home-prompt-examples" title={promptExamples.title} description={promptExamples.description} />
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {promptExamples.items.map((item) => (
            <article key={item.title} className={cardClassName}>
              <h3 className={h3ClassName}>{item.title}</h3>
              <blockquote className="mt-3 border-l-2 border-indigo-400/50 pl-3 text-sm text-neutral-200">
                {item.prompt}
              </blockquote>
              <p className={`mt-3 ${bodyClassName}`}>{item.description}</p>
            </article>
          ))}
        </div>
        <p className={`mt-6 max-w-3xl ${footnoteClassName}`}>
          <strong className="font-semibold text-neutral-200">{promptExamples.formula.label}</strong>{" "}
          {promptExamples.formula.text}
        </p>
      </section>

      {/* 5. What videos work best */}
      <section className={sectionClassName} aria-labelledby="home-best-videos">
        <SectionHeader id="home-best-videos" title={bestVideos.title} description={bestVideos.description} />
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[bestVideos.works, bestVideos.problems].map((group) => (
            <article key={group.title} className={cardClassName}>
              <h3 className={h3ClassName}>{group.title}</h3>
              <ul className={listClassName}>
                {group.items.map((entry) => (
                  <li key={entry}>{entry}</li>
                ))}
              </ul>
            </article>
          ))}
          <article className={cardClassName}>
            <h3 className={h3ClassName}>{bestVideos.prep.title}</h3>
            <ol className={`${listClassName} list-decimal`}>
              {bestVideos.prep.items.map((entry) => (
                <li key={entry}>{entry}</li>
              ))}
            </ol>
          </article>
        </div>
        <p className={`mt-6 max-w-3xl ${footnoteClassName}`}>{bestVideos.footnote}</p>
      </section>

      {/* 6. Settings & supported formats */}
      <section className={sectionClassName} aria-labelledby="home-settings">
        <SectionHeader id="home-settings" title={settings.title} />
        <p className={leadClassName}>{settings.description}</p>
        <div className="relative mt-8 overflow-x-auto rounded-2xl border border-white/5 bg-panel">
          <table className={comparisonTableClassName}>
            <caption className="sr-only">{settings.table.caption}</caption>
            <thead>
              <tr className="border-b border-white/5">
                <th
                  scope="col"
                  className={cn(
                    comparisonCellClassName,
                    "sticky left-0 z-10 min-w-56 bg-panel text-sm font-medium text-neutral-400 sm:text-base",
                  )}
                >
                  {settings.table.featureHeader}
                </th>
                {settings.table.columns.map((column) => (
                  <th
                    key={column}
                    scope="col"
                    className={cn(
                      comparisonCellClassName,
                      "font-semibold text-neutral-50",
                    )}
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {settings.table.rows.map((row) => (
                <tr key={row.label}>
                  <th
                    scope="row"
                    className={cn(
                      comparisonCellClassName,
                      "sticky left-0 z-[1] min-w-56 bg-panel font-semibold text-neutral-100",
                    )}
                  >
                    {row.label}
                  </th>
                  {row.values.map((value, index) => (
                    <td
                      key={`${row.label}-${index}`}
                      className={cn(comparisonCellClassName, "text-neutral-300")}
                    >
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={`mt-4 text-center ${footnoteClassName}`}>{settings.table.footnote}</p>
      </section>

      {/* 7. FAQ */}
      <section className={sectionClassName} aria-labelledby="home-faq">
        <SectionHeader id="home-faq" title={faq.title} />
        <div className="mt-8 divide-y divide-white/5 rounded-2xl border border-white/5 bg-panel">
          {faq.items.map((item) => (
            <details key={item.question} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
                <h3 className="text-xl font-medium text-neutral-100">{item.question}</h3>
                <span className="text-neutral-500 transition-transform group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="mt-3 text-base leading-7 text-neutral-400">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      {/* 8. Closing CTA */}
      <section
        className={cn(sectionClassName, "pb-16 lg:pb-20")}
        aria-labelledby="home-closing"
      >
        <LandingFinalCta
          headingId="home-closing"
          title={closing.title}
          subtitle={closing.description}
          buttonText={closing.cta}
          scrollTargetId={startAnchorId}
        />
      </section>
    </div>
  );
}

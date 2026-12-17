import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Locale, VideoExtendHomeDictionary } from "@markless/shared/src/i18n/types";
import { buildWorkspacePath } from "@/lib/workspace/paths";
import { HOME_EXAMPLE_MEDIA } from "./home-example-media";

interface HomeLandingSectionsProps {
  locale: Locale;
  dictionary: VideoExtendHomeDictionary["landing"];
  /** 页面顶部锚点 id，用于收尾 CTA 回到工作台 */
  startAnchorId: string;
}

const sectionClassName = "mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 lg:py-16";
const h2ClassName = "text-2xl font-semibold tracking-tight text-neutral-50 sm:text-3xl";
const h3ClassName = "text-lg font-semibold text-neutral-50";
const bodyClassName = "text-sm leading-relaxed text-neutral-400";
const cardClassName = "rounded-2xl border border-white/5 bg-panel p-5";

export function HomeLandingSections({ locale, dictionary, startAnchorId }: HomeLandingSectionsProps) {
  const { intro, keyFeatures, howItWorks, models, examples, promptGuide, limits, pricing, faq, closing } = dictionary;

  return (
    <div className="border-t border-studio-border/60 bg-workspace">
      <section className={sectionClassName} aria-labelledby="home-intro">
        <h2 id="home-intro" className={h2ClassName}>{intro.title}</h2>
        <div className="mt-4 max-w-3xl space-y-4">
          {intro.paragraphs.map((paragraph) => (
            <p key={paragraph} className="text-base leading-relaxed text-neutral-300">{paragraph}</p>
          ))}
        </div>
      </section>

      <section className={sectionClassName} aria-labelledby="home-key-features">
        <h2 id="home-key-features" className={h2ClassName}>{keyFeatures.title}</h2>
        <p className="mt-3 max-w-2xl text-base text-neutral-400">{keyFeatures.description}</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {keyFeatures.items.map((item) => (
            <article key={item.title} className={cardClassName}>
              <h3 className={h3ClassName}>{item.title}</h3>
              <p className={`mt-2 ${bodyClassName}`}>{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={sectionClassName} aria-labelledby="home-how-it-works">
        <h2 id="home-how-it-works" className={h2ClassName}>{howItWorks.title}</h2>
        <p className="mt-3 max-w-2xl text-base text-neutral-400">{howItWorks.description}</p>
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

      <section className={sectionClassName} aria-labelledby="home-models">
        <h2 id="home-models" className={h2ClassName}>{models.title}</h2>
        <p className="mt-3 max-w-2xl text-base text-neutral-400">{models.description}</p>
        <div className="mt-8 overflow-x-auto rounded-2xl border border-white/5 bg-panel">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <caption className="sr-only">{models.table.caption}</caption>
            <thead>
              <tr className="border-b border-white/5">
                <th scope="col" className="px-5 py-3 font-medium text-neutral-500">{models.table.featureHeader}</th>
                {models.table.columns.map((column) => (
                  <th key={column} scope="col" className="px-5 py-3 font-semibold text-neutral-50">{column}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {models.table.rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className="px-5 py-3 font-medium text-neutral-300">{row.label}</th>
                  {row.values.map((value, index) => (
                    <td key={`${row.label}-${index}`} className="px-5 py-3 text-neutral-400">{value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {models.items.map((item) => (
            <article key={item.name} className={cardClassName}>
              <h3 className={h3ClassName}>{item.name}</h3>
              <p className={`mt-2 ${bodyClassName}`}>{item.description}</p>
            </article>
          ))}
        </div>
      </section>
      <section className={sectionClassName} aria-labelledby="home-examples">
        <h2 id="home-examples" className={h2ClassName}>{examples.title}</h2>
        <p className="mt-3 max-w-2xl text-base text-neutral-400">{examples.description}</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {examples.items.map((item, index) => {
            const media = HOME_EXAMPLE_MEDIA[index];
            const hasMedia = Boolean(media?.before && media?.after);
            return (
              <article key={item.title} className={cardClassName}>
                {hasMedia && media ? (
                  <div className="mb-4 grid grid-cols-2 gap-2">
                    {([
                      [examples.labels.before, media.before],
                      [examples.labels.after, media.after],
                    ] as const).map(([label, src]) => (
                      <figure key={label} className="overflow-hidden rounded-xl bg-black">
                        <video
                          src={src}
                          poster={media.poster}
                          muted
                          loop
                          playsInline
                          preload="none"
                          controls
                          aria-label={`${item.title}: ${label}`}
                          className="aspect-video w-full object-cover"
                        />
                        <figcaption className="px-2 py-1 text-xs text-neutral-500">{label}</figcaption>
                      </figure>
                    ))}
                  </div>
                ) : null}
                <h3 className={h3ClassName}>{item.title}</h3>
                <p className={`mt-2 ${bodyClassName}`}>{item.description}</p>
                <dl className="mt-4 space-y-1.5 text-sm">
                  <div className="flex gap-2">
                    <dt className="shrink-0 text-neutral-500">{examples.labels.model}</dt>
                    <dd className="text-neutral-300">{item.model}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="shrink-0 text-neutral-500">{examples.labels.length}</dt>
                    <dd className="text-neutral-300">{item.length}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="shrink-0 text-neutral-500">{examples.labels.prompt}</dt>
                    <dd className="text-neutral-300">&ldquo;{item.prompt}&rdquo;</dd>
                  </div>
                </dl>
              </article>
            );
          })}
        </div>
      </section>
      <section className={sectionClassName} aria-labelledby="home-prompt-guide">
        <h2 id="home-prompt-guide" className={h2ClassName}>{promptGuide.title}</h2>
        <p className="mt-3 max-w-2xl text-base text-neutral-400">{promptGuide.description}</p>
        <div className={`mt-8 ${cardClassName}`}>
          <h3 className={h3ClassName}>{promptGuide.formula.title}</h3>
          <p className={`mt-2 ${bodyClassName}`}>{promptGuide.formula.description}</p>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {promptGuide.comparisons.map((item) => (
            <div key={item.strong} className={cardClassName}>
              <p className="text-xs font-medium uppercase tracking-wide text-red-400">{promptGuide.labels.weak}</p>
              <p className="mt-1 text-sm text-neutral-400">&ldquo;{item.weak}&rdquo;</p>
              <p className="mt-4 text-xs font-medium uppercase tracking-wide text-emerald-400">{promptGuide.labels.strong}</p>
              <p className="mt-1 text-sm text-neutral-200">&ldquo;{item.strong}&rdquo;</p>
            </div>
          ))}
        </div>
        <h3 className={`mt-8 ${h3ClassName}`}>{promptGuide.tips.title}</h3>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-neutral-400">
          {promptGuide.tips.items.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </section>

      <section className={sectionClassName} aria-labelledby="home-limits">
        <h2 id="home-limits" className={h2ClassName}>{limits.title}</h2>
        <p className="mt-3 max-w-2xl text-base text-neutral-400">{limits.description}</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {limits.items.map((item) => (
            <article key={item.title} className={cardClassName}>
              <h3 className={h3ClassName}>{item.title}</h3>
              <p className={`mt-2 ${bodyClassName}`}>{item.description}</p>
            </article>
          ))}
        </div>
      </section>
      <section className={sectionClassName} aria-labelledby="home-pricing">
        <div className="rounded-2xl border border-white/5 bg-panel p-6 sm:p-8">
          <h2 id="home-pricing" className={h2ClassName}>{pricing.title}</h2>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-neutral-400">{pricing.description}</p>
          <Link
            href={buildWorkspacePath("/pricing", locale)}
            className="mt-6 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-400"
          >
            {pricing.cta}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className={sectionClassName} aria-labelledby="home-faq">
        <h2 id="home-faq" className={h2ClassName}>{faq.title}</h2>
        <div className="mt-8 divide-y divide-white/5 rounded-2xl border border-white/5 bg-panel">
          {faq.items.map((item) => (
            <details key={item.question} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium text-neutral-100 [&::-webkit-details-marker]:hidden">
                <h3 className="text-base font-medium">{item.question}</h3>
                <span className="text-neutral-500 transition-transform group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-neutral-400">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className={`${sectionClassName} text-center`} aria-labelledby="home-closing">
        <h2 id="home-closing" className={h2ClassName}>{closing.title}</h2>
        <p className="mx-auto mt-3 max-w-xl text-base text-neutral-400">{closing.description}</p>
        <a
          href={`#${startAnchorId}`}
          className="mt-6 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-400"
        >
          {closing.cta}
          <ArrowRight className="size-4" aria-hidden="true" />
        </a>
      </section>
    </div>
  );
}

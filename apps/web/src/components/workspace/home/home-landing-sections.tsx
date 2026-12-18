import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Clapperboard,
  ShoppingBag,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { cn } from "@markless/shared/src/lib/utils";
import { LandingFinalCta } from "@/components/marketing/landing-final-cta";
import type { Locale, VideoExtendHomeDictionary } from "@markless/shared/src/i18n/types";
import { MARKETING_MEDIA } from "@/config/marketing-media";
import { CopyPromptButton } from "./copy-prompt-button";
import { MarketingLoopVideo } from "./marketing-loop-video";
import { ScrollToTargetButton } from "./scroll-to-target-button";

interface HomeLandingSectionsProps {
  locale: Locale;
  dictionary: VideoExtendHomeDictionary["landing"];
  /** 页面顶部锚点 id，用于收尾 CTA 回到工作台 */
  startAnchorId: string;
}

const sectionClassName = "mx-auto w-full max-w-5xl px-4 py-14 sm:px-6 lg:py-20";
const bandSectionClassName = "mx-auto w-full max-w-5xl px-4 py-14 sm:px-6 lg:py-18";
/** 与全站营销章节 H2 对齐 */
const h2ClassName = "text-3xl font-bold tracking-tight text-neutral-50 sm:text-4xl";
const h3ClassName = "text-lg font-semibold tracking-tight text-neutral-50";
const bodyClassName = "text-base leading-7 text-neutral-400";
const leadClassName = "mx-auto mt-3 max-w-2xl text-center text-base leading-7 text-neutral-400 sm:text-lg";
const comparisonTableClassName =
  "w-full min-w-[680px] border-collapse text-left text-sm leading-6 sm:text-base sm:leading-7";
const comparisonCellClassName = "px-6 py-4";

/** What Can You Make 四项场景对应的语义图标 */
const USE_CASE_ICONS = [ShoppingBag, Smartphone, Clapperboard, Sparkles] as const;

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
        <p className={cn(leadClassName, descriptionClassName)}>
          {description}
        </p>
      ) : null}
    </header>
  );
}

function formatStepIndex(index: number) {
  return String(index + 1).padStart(2, "0");
}

export function HomeLandingSections({ dictionary, startAnchorId }: HomeLandingSectionsProps) {
  const { useCases, keyFeatures, howItWorks, promptExamples, bestVideos, settings, faq, closing } = dictionary;

  return (
    <div className="border-t border-studio-border/60 bg-workspace">
      {/* 1. Key Features (What You Can Control) — 深黑底 + Z 字形视频与文字交替 */}
      <section className={sectionClassName} aria-labelledby="home-key-features">
        <SectionHeader id="home-key-features" title={keyFeatures.title} description={keyFeatures.description} />
        <div className="mt-10 space-y-12 sm:mt-14 sm:space-y-16">
          {keyFeatures.items.map((item, index) => {
            const media = MARKETING_MEDIA.videoExtendHome.keyFeatureSlots[index];
            return (
              <article
                key={item.title}
                className="grid items-center gap-6 sm:gap-8 lg:grid-cols-12 lg:gap-12"
              >
                <div
                  className={cn(
                    "space-y-3 sm:space-y-4 lg:col-span-5",
                    index % 2 === 1 && "lg:order-2",
                  )}
                >
                  <div className="inline-flex items-center gap-2.5 font-mono text-xs font-medium tracking-widest text-indigo-300/80" aria-hidden="true">
                    <span>{formatStepIndex(index)}</span>
                    <span className="h-px w-6 bg-indigo-400/40" />
                  </div>
                  <h3 className="text-xl font-semibold tracking-tight text-neutral-50 sm:text-2xl">
                    {item.title}
                  </h3>
                  <p className="text-base leading-7 text-neutral-400 sm:text-[17px]">
                    {item.description}
                  </p>
                </div>
                <div className={cn("lg:col-span-7", index % 2 === 1 && "lg:order-1")}>
                  <div className="rounded-2xl border border-white/10 bg-panel/60 p-1.5 shadow-xl shadow-black/30">
                    <div className="aspect-video w-full overflow-hidden rounded-xl bg-neutral-950">
                      {media?.videoUrl ? (
                        <MarketingLoopVideo
                          src={media.videoUrl}
                          poster={media.posterUrl || undefined}
                          label={item.videoAlt}
                        />
                      ) : null}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <div className="mt-12 flex justify-center sm:mt-14">
          <ScrollToTargetButton label={keyFeatures.cta} targetId={startAnchorId} />
        </div>
      </section>

      {/* 2. Use Cases (What Can You Make) — 炭灰底色带 + 2×2 极细分割网格与场景图标 */}
      <div className="border-y border-white/5 bg-sidebar/80">
        <section className={bandSectionClassName} aria-labelledby="home-use-cases">
          <SectionHeader id="home-use-cases" title={useCases.title} description={useCases.description} />
          <div className="mt-10 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.06] shadow-lg shadow-black/20">
            <div className="grid gap-px sm:grid-cols-2">
              {useCases.items.map((item, index) => {
                const Icon = USE_CASE_ICONS[index % USE_CASE_ICONS.length];
                return (
                  <article
                    key={item.title}
                    className="bg-panel/95 p-6 transition-colors hover:bg-elevated/70 sm:p-8"
                  >
                    <div className="flex size-10 items-center justify-center rounded-xl border border-indigo-400/20 bg-indigo-500/10 text-indigo-300" aria-hidden="true">
                      <Icon className="size-5" />
                    </div>
                    <h3 className={`mt-5 ${h3ClassName}`}>{item.title}</h3>
                    <p className={`mt-2 ${bodyClassName}`}>{item.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* 3. How to use — 深黑底 + 去卡片化横向 3 步连线流程 */}
      <section className={sectionClassName} aria-labelledby="home-how-it-works">
        <SectionHeader id="home-how-it-works" title={howItWorks.title} description={howItWorks.description} />
        <ol className="mt-10 grid gap-8 sm:mt-12 md:grid-cols-3 md:gap-10">
          {howItWorks.steps.map((step, index) => {
            const isLast = index === howItWorks.steps.length - 1;
            return (
              <li key={step.title} className="flex flex-col">
                <div className="flex items-center gap-4">
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-indigo-400/30 bg-indigo-500/10 font-mono text-sm font-semibold text-indigo-200"
                    aria-hidden="true"
                  >
                    {formatStepIndex(index)}
                  </span>
                  {!isLast ? (
                    <span
                      className="hidden h-px flex-1 bg-gradient-to-r from-indigo-400/40 via-white/10 to-transparent md:block"
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
                <h3 className={`mt-5 ${h3ClassName}`}>{step.title}</h3>
                <p className={`mt-2 ${bodyClassName}`}>{step.description}</p>
              </li>
            );
          })}
        </ol>
        <div className="mt-10 flex justify-center">
          <ScrollToTargetButton label={howItWorks.cta} targetId={startAnchorId} />
        </div>
      </section>

      {/* 4. Prompt examples — 炭灰底色带 + 工具风可复制模板卡 + 跨栏公式高亮条 */}
      <div className="border-y border-white/5 bg-sidebar/80">
        <section className={bandSectionClassName} aria-labelledby="home-prompt-examples">
          <SectionHeader id="home-prompt-examples" title={promptExamples.title} description={promptExamples.description} />
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {promptExamples.items.map((item) => (
              <article
                key={item.title}
                className="flex flex-col rounded-2xl border border-white/10 bg-panel p-5 sm:p-6"
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className={h3ClassName}>{item.title}</h3>
                  <CopyPromptButton
                    text={item.prompt}
                    copyLabel={promptExamples.copy}
                    copiedLabel={promptExamples.copied}
                  />
                </div>
                <blockquote className="mt-4 rounded-xl border border-white/[0.07] bg-workspace px-4 py-3.5 text-sm leading-6 text-neutral-100">
                  {item.prompt}
                </blockquote>
                <p className="mt-3.5 text-sm leading-6 text-neutral-400 sm:text-base sm:leading-7">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
          <div className="mt-6 flex items-start gap-3.5 rounded-2xl border border-indigo-400/20 bg-indigo-500/[0.06] px-5 py-4">
            <Sparkles className="mt-1 size-4 shrink-0 text-indigo-300" aria-hidden="true" />
            <p className="text-sm leading-6 text-neutral-300 sm:text-base sm:leading-7">
              <strong className="font-semibold text-neutral-50">{promptExamples.formula.label}:</strong>{" "}
              {promptExamples.formula.text}
            </p>
          </div>
        </section>
      </div>

      {/* 5. What videos work best — 深黑底 + 上 2 语义对比 + 下 1 横向 4 步准备清单 */}
      <section className={sectionClassName} aria-labelledby="home-best-videos">
        <SectionHeader id="home-best-videos" title={bestVideos.title} description={bestVideos.description} />
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <article className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-panel p-6 sm:p-7">
            <span
              className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-emerald-400/70 via-emerald-400/25 to-transparent"
              aria-hidden="true"
            />
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="size-5 text-emerald-400" aria-hidden="true" />
              <h3 className={h3ClassName}>{bestVideos.works.title}</h3>
            </div>
            <ul className="mt-5 space-y-3 text-base leading-6 text-neutral-300">
              {bestVideos.works.items.map((entry) => (
                <li key={entry} className="flex items-start gap-3">
                  <Check className="mt-1 size-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  <span>{entry}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="relative overflow-hidden rounded-2xl border border-amber-500/20 bg-panel p-6 sm:p-7">
            <span
              className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-amber-400/70 via-amber-400/25 to-transparent"
              aria-hidden="true"
            />
            <div className="flex items-center gap-2.5">
              <AlertCircle className="size-5 text-amber-400" aria-hidden="true" />
              <h3 className={h3ClassName}>{bestVideos.problems.title}</h3>
            </div>
            <ul className="mt-5 space-y-3 text-base leading-6 text-neutral-300">
              {bestVideos.problems.items.map((entry) => (
                <li key={entry} className="flex items-start gap-3">
                  <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-amber-400/80" aria-hidden="true" />
                  <span>{entry}</span>
                </li>
              ))}
            </ul>
          </article>
        </div>

        <article className="mt-5 rounded-2xl border border-white/10 bg-panel/70 p-6 sm:p-7">
          <h3 className={h3ClassName}>{bestVideos.prep.title}</h3>
          <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {bestVideos.prep.items.map((entry, index) => (
              <li
                key={entry}
                className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-workspace/60 p-4"
              >
                <span className="font-mono text-xs font-semibold text-indigo-300" aria-hidden="true">
                  {formatStepIndex(index)}
                </span>
                <span className="text-sm leading-6 text-neutral-300">{entry}</span>
              </li>
            ))}
          </ol>
        </article>
      </section>

      {/* 6. Settings & supported formats — 炭灰底色带 + 清晰数据表与能力徽章 */}
      <div className="border-y border-white/5 bg-sidebar/80">
        <section className={bandSectionClassName} aria-labelledby="home-settings">
          <SectionHeader id="home-settings" title={settings.title} description={settings.description} />
          <div className="relative mt-10 overflow-x-auto rounded-2xl border border-white/10 bg-panel shadow-lg shadow-black/20">
            <table className={comparisonTableClassName}>
              <caption className="sr-only">{settings.table.caption}</caption>
              <thead>
                <tr className="border-b border-white/10 bg-elevated">
                  <th
                    scope="col"
                    className={cn(
                      comparisonCellClassName,
                      "sticky left-0 z-10 min-w-52 bg-elevated text-xs font-semibold tracking-wider text-neutral-400 uppercase sm:text-sm",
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
                        "text-xs font-semibold tracking-wider text-neutral-300 uppercase sm:text-sm",
                      )}
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {settings.table.rows.map((row) => (
                  <tr key={row.label} className="group transition-colors hover:bg-white/[0.025]">
                    <th
                      scope="row"
                      className={cn(
                        comparisonCellClassName,
                        "sticky left-0 z-[1] min-w-52 bg-panel font-semibold text-neutral-50 transition-colors group-hover:bg-elevated",
                      )}
                    >
                      {row.label}
                    </th>
                    {row.values.map((value, index) => {
                      const isPositive = value.trim().toLowerCase() === "yes";
                      return (
                        <td
                          key={`${row.label}-${index}`}
                          className={cn(comparisonCellClassName, "text-neutral-200")}
                        >
                          {isPositive ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-0.5 text-sm font-medium text-emerald-300">
                              <Check className="size-3.5" aria-hidden="true" />
                              {value}
                            </span>
                          ) : (
                            value
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {settings.specs.map((spec) => (
              <div
                key={spec.label}
                className="rounded-xl border border-white/[0.08] bg-panel/70 px-4 py-3.5"
              >
                <dt className="text-xs font-medium tracking-wide text-neutral-400 uppercase">
                  {spec.label}
                </dt>
                <dd className="mt-1 text-sm font-semibold text-neutral-100">
                  {spec.value}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex justify-center">
            <ScrollToTargetButton label={settings.cta} targetId={startAnchorId} />
          </div>
        </section>
      </div>

      {/* 7. FAQ — 深黑底 + 居中标题与手风琴列表 */}
      <section className={sectionClassName} aria-labelledby="home-faq">
        <SectionHeader id="home-faq" title={faq.title} />
        <div className="mt-10 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/10 bg-panel/80">
          {faq.items.map((item) => (
            <details key={item.question} className="group px-5 py-4 transition-colors hover:bg-white/[0.02] sm:px-6 sm:py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
                <h3 className="text-base font-medium text-neutral-100 sm:text-lg">{item.question}</h3>
                <ChevronDown
                  className="size-5 shrink-0 text-neutral-400 transition-transform duration-200 group-open:rotate-180 group-open:text-indigo-300"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-3 pr-6 text-base leading-7 text-neutral-400">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      {/* 8. Closing CTA — 深黑底 + 品牌微光焦点卡片 */}
      <section
        className="mx-auto w-full max-w-5xl px-4 pt-4 pb-16 sm:px-6 lg:pt-6 lg:pb-24"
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

import type { ReactNode } from "react";
import { Globe, Mail, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@markless/shared/src/lib/utils";

export interface LegalNavItem {
    id: string;
    title: string;
}

const legalNavChipClassName =
    "rounded-full border border-white/5 bg-panel/60 px-4 py-2 text-sm text-muted-foreground transition-colors hover:border-white/10 hover:text-foreground";

const legalTocAsideClassName =
    "sticky top-24 rounded-2xl border border-white/5 bg-panel/80 p-4";

export function LegalParagraphs({ paragraphs }: { paragraphs: string[] }) {
    return (
        <div className="space-y-4">
            {paragraphs.map((paragraph, index) => (
                <p key={index} className="text-base leading-7 text-muted-foreground">
                    {paragraph}
                </p>
            ))}
        </div>
    );
}

export function LegalBulletList({
    items,
    bulletClassName = "bg-primary/80",
}: {
    items: string[];
    bulletClassName?: string;
}) {
    return (
        <ul className="space-y-3">
            {items.map((item, index) => (
                <li key={index} className="flex items-start gap-3">
                    <span className={cn("mt-2.5 h-2.5 w-2.5 flex-none rounded-full", bulletClassName)} />
                    <span className="text-base leading-7 text-muted-foreground">{item}</span>
                </li>
            ))}
        </ul>
    );
}

export function renderLegalContactItem(item: string, index: number) {
    const [labelPart, ...valueParts] = item.split(":");
    const label = labelPart.trim();
    const value = valueParts.join(":").trim();
    const normalizedLabel = label.toLowerCase();
    const isEmail = normalizedLabel === "email" && value.length > 0;
    const isWebsite = normalizedLabel === "website" && value.length > 0;
    const href = isEmail ? `mailto:${value}` : isWebsite ? value : null;
    const Icon = isEmail ? Mail : isWebsite ? Globe : Shield;

    return (
        <div
            key={index}
            className="flex items-start gap-3 rounded-xl border border-white/5 bg-background/50 px-4 py-3"
        >
            <Icon
                className={cn(
                    "mt-0.5 h-5 w-5 flex-none",
                    isEmail ? "text-cta" : isWebsite ? "text-primary" : "text-muted-foreground",
                )}
            />
            <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
                    {label}
                </p>
                {href ? (
                    <a
                        href={href}
                        className="mt-1 block break-all text-[15px] font-medium leading-6 text-foreground/90 transition-colors hover:text-primary"
                    >
                        {value}
                    </a>
                ) : (
                    <p className="mt-1 text-[15px] font-medium leading-6 text-foreground/90">
                        {value || item}
                    </p>
                )}
            </div>
        </div>
    );
}

export function LegalPageShell({
    title,
    description,
    lastUpdated,
    sections,
    summary,
    children,
}: {
    title: string;
    description: string;
    lastUpdated: string;
    sections: LegalNavItem[];
    summary?: ReactNode;
    children: ReactNode;
}) {
    return (
        <div className="mx-auto max-w-6xl">
            <header className="pb-8 sm:pb-10">
                <div className="flex flex-wrap items-center gap-3">
                    <Badge variant="outline" className="rounded-full px-4 py-1 text-xs font-medium">
                        {title}
                    </Badge>
                    <span className="text-sm text-muted-foreground">{lastUpdated}</span>
                </div>
                <h1 className="mt-6 max-w-3xl text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
                    {title}
                </h1>
                <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
                    {description}
                </p>
                {summary ? <div className="mt-8 max-w-4xl">{summary}</div> : null}
                <nav
                    className="mt-8 flex flex-wrap gap-2.5 lg:hidden"
                    aria-label={title}
                >
                    {sections.map((section) => (
                        <a key={section.id} href={`#${section.id}`} className={legalNavChipClassName}>
                            {section.title}
                        </a>
                    ))}
                </nav>
            </header>

            <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_240px] lg:items-start lg:gap-12">
                <div className="min-w-0 space-y-12 sm:space-y-14">{children}</div>

                <aside className="hidden lg:block">
                    <div className={legalTocAsideClassName}>
                        <p className="mb-3 px-2 text-xs font-medium text-muted-foreground">{lastUpdated}</p>
                        <nav className="space-y-0.5" aria-label={title}>
                            {sections.map((section) => (
                                <a
                                    key={section.id}
                                    href={`#${section.id}`}
                                    className="block rounded-xl px-3 py-2.5 text-sm leading-6 text-muted-foreground transition-colors hover:bg-background/40 hover:text-foreground"
                                >
                                    {section.title}
                                </a>
                            ))}
                        </nav>
                    </div>
                </aside>
            </div>
        </div>
    );
}

export function LegalSection({
    id,
    title,
    children,
    className,
}: {
    id: string;
    title: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <section
            id={id}
            className={cn(
                "scroll-mt-28 border-b border-white/5 pb-12 last:border-b-0 last:pb-0",
                className,
            )}
        >
            <div className="mb-6 flex items-center gap-4">
                <div className="h-10 w-1 shrink-0 rounded-full bg-gradient-to-b from-primary to-cta" />
                <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    {title}
                </h2>
            </div>
            {children}
        </section>
    );
}

/** 强调块（摘要、联系信息等）单层 panel */
export const legalPanelClassName =
    "rounded-2xl border border-white/5 bg-panel p-6 sm:p-8";

/** @deprecated 使用 legalPanelClassName */
export const legalCardClassName = legalPanelClassName;

/** 与 Pricing / Blog 营销页一致的法务页外层背景 */
export const legalPageBackgroundClassName =
    "min-h-screen overflow-x-hidden bg-gradient-to-b from-primary/10 via-background to-background";
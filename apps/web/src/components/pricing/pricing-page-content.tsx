"use client";

import Link from "next/link";
import type { PricingPageDictionary } from "@markless/shared/src/i18n/types";
import { usePublicBrand } from "@/components/providers/public-brand-provider";
import { useLocale } from "@/hooks/use-locale";
import { MarketingFAQ } from "@/components/marketing/marketing-faq";
import { PricingSubscriptionGrid } from "@/components/pricing";
import { useAuthenticatedUserCredits } from "@/hooks/use-authenticated-user-credits";

interface PricingPageContentProps {
    dictionary: PricingPageDictionary;
}

/** 购买点附近的续费、退款与条款提示（订阅合规要求清晰展示） */
function PricingLegalNote({ dictionary }: { dictionary: PricingPageDictionary["legalNote"] }) {
    const { locale } = useLocale();
    const { supportEmail } = usePublicBrand();
    const prefix = locale === "en" ? "" : `/${locale}`;
    const linkClassName = "underline underline-offset-2 transition-colors hover:text-foreground";
    const [beforeTerms, afterTerms = ""] = dictionary.agreement.split("{terms}");
    const [betweenLinks, afterPrivacy = ""] = afterTerms.split("{privacy}");

    return (
        <div className="mx-auto mt-10 max-w-3xl space-y-2 text-center text-sm text-muted-foreground">
            <p>{dictionary.billing}</p>
            <p>
                {beforeTerms}
                <Link href={`${prefix}/terms`} className={linkClassName}>{dictionary.termsLabel}</Link>
                {betweenLinks}
                <Link href={`${prefix}/privacy`} className={linkClassName}>{dictionary.privacyLabel}</Link>
                {afterPrivacy}
            </p>
            {supportEmail ? (
                <p>
                    <a href={`mailto:${supportEmail}`} className={linkClassName}>{dictionary.supportLabel}</a>
                </p>
            ) : null}
        </div>
    );
}

export function PricingPageContent({ dictionary }: PricingPageContentProps) {
    const { bootstrap, bootstrapLoading, creditsData, isAuthenticated } =
        useAuthenticatedUserCredits();

    const faqItems = dictionary.faqs;

    return (
        <div className="h-full min-h-0 overflow-x-hidden overflow-y-auto bg-gradient-to-b from-primary/10 via-background to-background">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="space-y-0">
                    <section className="pb-10 pt-16 text-center">
                        <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
                            {dictionary.title}
                        </h1>
                        {dictionary.description ? (
                            <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
                                {dictionary.description}
                            </p>
                        ) : null}
                    </section>

                    <section className="pb-20" aria-labelledby="pricing-plans-heading">
                        <h2
                            id="pricing-plans-heading"
                            className="sr-only"
                        >
                            {dictionary.plansSectionTitle}
                        </h2>
                        <PricingSubscriptionGrid
                            dictionary={dictionary.subscriptionGrid}
                            includeFreePlan={false}
                            isAuthenticated={isAuthenticated}
                            isBootstrapLoading={bootstrapLoading}
                            subscriptionPlanId={bootstrap?.subscription?.planId ?? null}
                            currentCredits={creditsData?.credits ?? null}
                        />
                        <PricingLegalNote dictionary={dictionary.legalNote} />
                    </section>
                </div>
            </div>
            <MarketingFAQ
                title={dictionary.faqTitle}
                subtitle={dictionary.faqSubtitle}
                items={faqItems}
            />
        </div>
    );
}

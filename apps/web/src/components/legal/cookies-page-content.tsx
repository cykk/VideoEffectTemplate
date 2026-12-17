import type { CookiesPageDictionary } from "@markless/shared/src/i18n/types";
import {
    LegalPageShell,
    LegalParagraphs,
    LegalSection,
    legalPageBackgroundClassName,
    legalPanelClassName,
} from "@/components/legal/legal-page-shared";
import { cn } from "@markless/shared/src/lib/utils";

export function CookiesPageContent({ dictionary }: { dictionary: CookiesPageDictionary }) {
  const sections = [
    { id: "how-we-use-cookies", title: dictionary.howWeUseCookies.title },
    { id: "cookie-types", title: dictionary.cookieTypes.title },
    { id: "manage-cookies", title: dictionary.manageCookies.title },
    { id: "data-retention", title: dictionary.dataRetention.title },
    { id: "updates", title: dictionary.updates.title },
    { id: "contact", title: dictionary.contact.title },
  ];
  const cookieGroups = [
    dictionary.howWeUseCookies.essential,
    dictionary.howWeUseCookies.analytics,
    dictionary.howWeUseCookies.functional,
    dictionary.howWeUseCookies.marketing,
  ];

  return (
    <main className={cn(legalPageBackgroundClassName, "px-4 py-8 sm:px-6 sm:py-12")}>
      <div className="mx-auto max-w-7xl lg:px-2">
        <LegalPageShell
          title={dictionary.title}
          description={dictionary.description}
          lastUpdated={dictionary.lastUpdated}
          sections={sections}
        >
          <LegalSection id="introduction" title={dictionary.introduction.title}>
            <LegalParagraphs paragraphs={[dictionary.introduction.content]} />
          </LegalSection>
          <LegalSection id="how-we-use-cookies" title={dictionary.howWeUseCookies.title}>
            <div className="space-y-4">
              <p className="text-base leading-7 text-muted-foreground">
                {dictionary.howWeUseCookies.subtitle}
              </p>
              {cookieGroups.map((group) => (
                <div key={group.title} className={legalPanelClassName}>
                  <h3 className="mb-2 text-lg font-semibold text-foreground">{group.title}</h3>
                  <p className="text-base leading-7 text-muted-foreground">{group.description}</p>
                  {group.examples.length > 0 ? (
                    <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                      {group.examples.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>
          </LegalSection>
          <LegalSection id="cookie-types" title={dictionary.cookieTypes.title}>
            <div className={cn(legalPanelClassName, "space-y-5")}>
              <p className="text-base leading-7 text-muted-foreground">{dictionary.cookieTypes.subtitle}</p>
              {[
                dictionary.cookieTypes.sessionCookies,
                dictionary.cookieTypes.persistentCookies,
                dictionary.cookieTypes.firstPartyCookies,
                dictionary.cookieTypes.thirdPartyCookies,
              ].map((item) => (
                <div key={item.title}>
                  <h3 className="font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-1 text-base leading-7 text-muted-foreground">{item.description}</p>
                </div>
              ))}
            </div>
          </LegalSection>
          <LegalSection id="manage-cookies" title={dictionary.manageCookies.title}>
            <div className={cn(legalPanelClassName, "space-y-5")}>
              <p className="text-base leading-7 text-muted-foreground">
                {dictionary.manageCookies.description}
              </p>
              <div>
                <h3 className="font-semibold text-foreground">
                  {dictionary.manageCookies.browserSettings.title}
                </h3>
                <p className="mt-1 text-base leading-7 text-muted-foreground">
                  {dictionary.manageCookies.browserSettings.description}
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {dictionary.manageCookies.browserSettings.instructions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-foreground">{dictionary.manageCookies.optOut.title}</h3>
                <p className="mt-1 text-base leading-7 text-muted-foreground">
                  {dictionary.manageCookies.optOut.description}
                </p>
                {dictionary.manageCookies.optOut.links.map((item) => (
                  <p key={item} className="mt-1 text-sm text-muted-foreground">
                    {item}
                  </p>
                ))}
              </div>
            </div>
          </LegalSection>
          {[dictionary.dataRetention, dictionary.updates].map((section, index) => (
            <LegalSection key={section.title} id={sections[index + 3].id} title={section.title}>
              <LegalParagraphs paragraphs={[section.content]} />
            </LegalSection>
          ))}
          <LegalSection id="contact" title={dictionary.contact.title}>
            <div className={legalPanelClassName}>
              <LegalParagraphs paragraphs={[dictionary.contact.content]} />
              <a
                className="mt-3 inline-block text-primary underline"
                href={`mailto:${dictionary.contact.email}`}
              >
                {dictionary.contact.email}
              </a>
            </div>
          </LegalSection>
          <div className={cn(legalPanelClassName, "mt-4")}>
            <LegalParagraphs paragraphs={[dictionary.consent.content]} />
          </div>
        </LegalPageShell>
      </div>
    </main>
  );
}
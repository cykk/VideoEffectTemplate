import type { CookiesPageDictionary } from "@markless/shared/src/i18n/types";
import { Card } from "@/components/ui/card";
import { LegalPageShell, LegalParagraphs, LegalSection, legalCardClassName } from "@/components/legal/legal-page-shared";

export function CookiesPageContent({ dictionary }: { dictionary: CookiesPageDictionary }) {
  const sections = [
    { id: "how-we-use-cookies", title: dictionary.howWeUseCookies.title },
    { id: "cookie-types", title: dictionary.cookieTypes.title },
    { id: "manage-cookies", title: dictionary.manageCookies.title },
    { id: "data-retention", title: dictionary.dataRetention.title },
    { id: "updates", title: dictionary.updates.title },
    { id: "contact", title: dictionary.contact.title },
  ];
  const cookieGroups = [dictionary.howWeUseCookies.essential, dictionary.howWeUseCookies.analytics,
    dictionary.howWeUseCookies.functional, dictionary.howWeUseCookies.marketing];

  return <main className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50 px-4 py-10 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 sm:px-6">
    <LegalPageShell title={dictionary.title} description={dictionary.description} lastUpdated={dictionary.lastUpdated} sections={sections}>
      <LegalSection id="introduction" title={dictionary.introduction.title}>
        <Card className={`p-6 ${legalCardClassName}`}><LegalParagraphs paragraphs={[dictionary.introduction.content]} /></Card>
      </LegalSection>
      <LegalSection id="how-we-use-cookies" title={dictionary.howWeUseCookies.title}>
        <div className="space-y-4"><p className="text-muted-foreground dark:text-slate-300">{dictionary.howWeUseCookies.subtitle}</p>
          {cookieGroups.map((group) => <Card key={group.title} className={`p-6 ${legalCardClassName}`}>
            <h3 className="mb-2 text-lg font-semibold text-foreground dark:text-slate-100">{group.title}</h3>
            <p className="text-[15px] leading-7 text-muted-foreground dark:text-slate-300">{group.description}</p>
            {group.examples.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground dark:text-slate-300">{group.examples.map((item) => <li key={item}>{item}</li>)}</ul>}
          </Card>)}
        </div>
      </LegalSection>
      <LegalSection id="cookie-types" title={dictionary.cookieTypes.title}>
        <Card className={`space-y-5 p-6 ${legalCardClassName}`}><p className="text-muted-foreground dark:text-slate-300">{dictionary.cookieTypes.subtitle}</p>
          {[dictionary.cookieTypes.sessionCookies, dictionary.cookieTypes.persistentCookies, dictionary.cookieTypes.firstPartyCookies, dictionary.cookieTypes.thirdPartyCookies].map((item) => <div key={item.title}><h3 className="font-semibold text-foreground dark:text-slate-100">{item.title}</h3><p className="mt-1 text-[15px] leading-7 text-muted-foreground dark:text-slate-300">{item.description}</p></div>)}
        </Card>
      </LegalSection>
      <LegalSection id="manage-cookies" title={dictionary.manageCookies.title}>
        <Card className={`space-y-5 p-6 ${legalCardClassName}`}><p className="text-muted-foreground dark:text-slate-300">{dictionary.manageCookies.description}</p>
          <div><h3 className="font-semibold text-foreground dark:text-slate-100">{dictionary.manageCookies.browserSettings.title}</h3><p className="mt-1 text-[15px] leading-7 text-muted-foreground dark:text-slate-300">{dictionary.manageCookies.browserSettings.description}</p><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground dark:text-slate-300">{dictionary.manageCookies.browserSettings.instructions.map((item) => <li key={item}>{item}</li>)}</ul></div>
          <div><h3 className="font-semibold text-foreground dark:text-slate-100">{dictionary.manageCookies.optOut.title}</h3><p className="mt-1 text-[15px] leading-7 text-muted-foreground dark:text-slate-300">{dictionary.manageCookies.optOut.description}</p>{dictionary.manageCookies.optOut.links.map((item) => <p key={item} className="mt-1 text-sm text-muted-foreground dark:text-slate-300">{item}</p>)}</div>
        </Card>
      </LegalSection>
      {[dictionary.dataRetention, dictionary.updates].map((section, index) => <LegalSection key={section.title} id={sections[index + 3].id} title={section.title}>
        <Card className={`p-6 ${legalCardClassName}`}><LegalParagraphs paragraphs={[section.content]} /></Card>
      </LegalSection>)}
      <LegalSection id="contact" title={dictionary.contact.title}>
        <Card className={`p-6 ${legalCardClassName}`}><LegalParagraphs paragraphs={[dictionary.contact.content]} /><a className="mt-3 inline-block text-primary underline" href={`mailto:${dictionary.contact.email}`}>{dictionary.contact.email}</a></Card>
      </LegalSection>
      <Card className={`mt-8 p-6 ${legalCardClassName}`}><LegalParagraphs paragraphs={[dictionary.consent.content]} /></Card>
    </LegalPageShell>
  </main>;
}

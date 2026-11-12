import Link from "next/link";
import type { BlogsPageDictionary } from "@markless/shared/src/i18n/types";
import { Button } from "@/components/ui/button";

interface BlogPostCTAProps {
  locale: string;
  content: BlogsPageDictionary["cta"];
}

export function BlogPostCTA({ locale, content }: BlogPostCTAProps) {
  const homeHref = locale === "en" ? "/" : `/${locale}`;

  return (
    <section className="mt-12 rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/10 via-card to-card p-8 text-center shadow-sm">
      <h2 className="text-2xl font-semibold tracking-tight text-foreground">
        {content.title}
      </h2>
      <p className="mx-auto mt-3 max-w-xl text-base text-muted-foreground">
        {content.description}
      </p>
      <Button asChild size="lg" className="mt-6 bg-cta text-cta-foreground hover:bg-cta-hover">
        <Link href={homeHref}>{content.button}</Link>
      </Button>
    </section>
  );
}

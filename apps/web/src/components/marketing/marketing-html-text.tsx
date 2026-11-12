import { cn } from "@markless/shared/src/lib/utils";

type MarketingHtmlTextProps = {
  html: string;
  className?: string;
  as?: "p" | "span" | "div";
};

export function MarketingHtmlText({
  html,
  className,
  as: Component = "p",
}: MarketingHtmlTextProps) {
  return (
    <Component
      className={cn(
        "[&_strong]:font-semibold [&_strong]:text-foreground",
        className
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

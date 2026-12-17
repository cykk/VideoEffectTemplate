"use client";

import { cn } from "@markless/shared/src/lib/utils";

interface SettingsSectionProps {
  id: string;
  title: string;
  description?: string;
  /** When true, title is sr-only (e.g. tab bar already shows the label). */
  hideTitle?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function SettingsSection({
  id,
  title,
  description,
  hideTitle = false,
  children,
  className,
}: SettingsSectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className={cn("space-y-4", className)}
    >
      <div>
        <h2
          id={`${id}-heading`}
          className={cn(
            "text-lg font-semibold text-foreground",
            hideTitle && "sr-only",
          )}
        >
          {title}
        </h2>
        {description ? (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}
import { BRAND_CONFIG } from "@markless/shared/src/lib/config/brand";

export interface EmailTemplateValues {
    brandName?: string;
    code?: string;
    year?: string | number;
}

/**
 * Interpolate `{brandName}`, `{code}`, and `{year}` in transactional email copy.
 * Brand display name defaults to {@link BRAND_CONFIG.primaryName} (env + i18n fallback).
 */
export function formatEmailTemplate(
    template: string,
    values: EmailTemplateValues = {},
): string {
    const brandName = values.brandName ?? BRAND_CONFIG.primaryName;
    let result = template.replace(/\{brandName\}/g, brandName);
    if (values.code !== undefined) {
        result = result.replace(/\{code\}/g, values.code);
    }
    if (values.year !== undefined) {
        result = result.replace(/\{year\}/g, String(values.year));
    }
    return result;
}
import "server-only";
import type { AppDictionary } from "@markless/shared/src/i18n/types";

const legacyLegalContent = /mp3\s?to\s?text|mp3totext|transcri(?:be|pt|ption)|subtitle|guest audio|uploaded audio/i;

function collectText(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(collectText);
  if (value && typeof value === "object") return Object.values(value).flatMap(collectText);
  return [];
}

export function isLegalContentReady(dictionary: AppDictionary): boolean {
  const content = collectText({
    privacy: dictionary.pages.privacy,
    terms: dictionary.pages.terms,
  }).join(" ");
  return !legacyLegalContent.test(content);
}

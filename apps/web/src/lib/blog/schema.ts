import { z } from "zod";
import enDictionary from "@markless/shared/src/i18n/locales/en.json";
import { BRAND_CONFIG } from "@markless/shared/src/lib/config/brand";

export const blogFrontmatterSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  publishedAt: z.string().min(1),
  updatedAt: z.string().optional(),
  tags: z.array(z.string()).default([]),
  draft: z.boolean().default(false),
  coverImage: z.string().optional(),
  author: z.string().default(BRAND_CONFIG.primaryName),
});

export type BlogFrontmatter = z.infer<typeof blogFrontmatterSchema>;

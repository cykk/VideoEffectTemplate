"use client";

import { useEffect, useState } from 'react';
import { apiFetch } from '@markless/shared/src/lib/http/client';

export type ShowcaseVideoItem = {
  id: string;
  videoUrl: string;
  posterUrl: string | null;
  sortOrder: number;
};

export function useShowcaseVideos(
  placement: 'home' | 'workspace',
  pageKey: 'home' | 'video-extend' | 'music-video',
  enabled = true,
) {
  const [items, setItems] = useState<ShowcaseVideoItem[]>([]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void apiFetch(`/api/marketing/showcase-videos?placement=${placement}&pageKey=${pageKey}`, { cache: 'no-store' })
      .then(response => response.ok ? response.json() : null)
      .then(payload => {
        if (active && Array.isArray(payload?.items)) setItems(payload.items as ShowcaseVideoItem[]);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [enabled, pageKey, placement]);

  return items;
}

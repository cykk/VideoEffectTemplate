"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { apiFetch } from "@markless/shared/src/lib/http/client";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";

export function FirstTouchCapture() {
  const pathname = usePathname();
  const search = useSearchParams();
  const { data, loading, isFetched } = useUserBootstrap();
  const lastRoute = useRef<string | null>(null);
  const boundUser = useRef<string | null>(null);

  useEffect(() => {
    if (!isFetched || loading) return;
    if (data?.authenticated && data.user) {
      if (boundUser.current === data.user.id) return;
      boundUser.current = data.user.id;
      void apiFetch("/api/attribution/bind", { method: "POST", cache: "no-store" });
      return;
    }
    const route = `${pathname}?${search.toString()}`;
    if (lastRoute.current === route) return;
    lastRoute.current = route;
    const params = new URLSearchParams(search.toString());
    const payload: Record<string, string> = {
      landing_path: pathname,
      referrer: document.referrer,
    };
    for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "ref"]) {
      const value = params.get(key);
      if (value) payload[key] = value;
    }
    void apiFetch("/api/attribution", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
  }, [data?.authenticated, data?.user?.id, isFetched, loading, pathname, search]);

  return null;
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LoaderCircle, Music2, Sparkles, Upload } from "lucide-react";
import type { Locale, MusicVideoHomeDictionary } from "@markless/shared/src/i18n/types";
import { apiFetch } from "@markless/shared/src/lib/http/client";
import { buildWorkspacePath } from "@/lib/workspace/paths";
import { resolveDisplayedCredits, type AiPricingRule } from "@/lib/ai-pricing";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";
import type { WorkspaceJobRow } from "@/components/workspace/workspace-job-types";
import {
  fetchMusicVideoJob,
  MUSIC_VIDEO_MAX_BYTES,
  submitMusicVideo,
  uploadMusicAudio,
  type MusicVideoJob,
} from "./music-video-api";

interface MusicVideoWorkspaceProps {
  locale: Locale;
  dictionary: MusicVideoHomeDictionary;
}

type AspectRatio = "portrait" | "landscape" | "square";
type VisualStyle = "cinematic" | "abstract" | "performance" | "animated";

const terminalStatuses = new Set(["succeeded", "failed", "canceled"]);
const acceptedExtensions = /\.(mp3|wav|m4a|aac|ogg|webm)$/i;
const aspectRatioValues: Record<AspectRatio, string> = {
  portrait: "9:16",
  landscape: "16:9",
  square: "1:1",
};

export function MusicVideoWorkspace({ locale, dictionary }: MusicVideoWorkspaceProps) {
  const { data: user } = useUserBootstrap();
  const [file, setFile] = useState<File | null>(null);
  const [reuseAudioToken, setReuseAudioToken] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("portrait");
  const [visualStyle, setVisualStyle] = useState<VisualStyle>("cinematic");
  const [available, setAvailable] = useState(false);
  const [credits, setCredits] = useState<number | null>(null);
  const [pricingRules, setPricingRules] = useState<AiPricingRule[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [job, setJob] = useState<MusicVideoJob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const repromptAttempted = useRef(false);

  useEffect(() => {
    let active = true;
    void apiFetch("/api/ai/music-video/config", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload) => {
        if (!active) return;
        setAvailable(Boolean(payload?.available));
        setCredits(typeof payload?.credits === "number" ? payload.credits : null);
        setPricingRules(Array.isArray(payload?.pricingRules) ? payload.pricingRules as AiPricingRule[] : null);
      })
      .catch(() => {
        if (active) setAvailable(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!user?.authenticated || repromptAttempted.current) return;
    const jobId = new URLSearchParams(window.location.search).get("repromptJob");
    if (!jobId) return;
    repromptAttempted.current = true;
    void (async () => {
      try {
        const [jobResponse, inputResponse] = await Promise.all([
          apiFetch(`/api/ai/jobs/${encodeURIComponent(jobId)}`, { cache: "no-store" }),
          apiFetch(`/api/ai/jobs/${encodeURIComponent(jobId)}/input?format=audio-token`, { cache: "no-store" }),
        ]);
        const jobPayload = await jobResponse.json();
        const inputPayload = await inputResponse.json();
        const previous = jobPayload?.job as WorkspaceJobRow | undefined;
        if (!jobResponse.ok || !inputResponse.ok || previous?.featureKey !== "music-video"
          || typeof inputPayload?.uploadToken !== "string") throw new Error("reprompt-unavailable");
        const options = previous.input?.options ?? {};
        const ratio = options.aspectRatio;
        const nextAspect = ratio === "16:9" ? "landscape" : ratio === "1:1" ? "square" : "portrait";
        const selectedStyle = (Object.keys(dictionary.style.options) as VisualStyle[]).find((style) =>
          previous.input?.prompt?.toLowerCase().includes(dictionary.style.options[style].toLowerCase()),
        ) ?? "cinematic";
        const ratioText = dictionary.aspectRatio.options[nextAspect];
        const direction = `Create a ${dictionary.style.options[selectedStyle].toLowerCase()} music video in ${ratioText} format.`;
        const previousPrompt = previous.input?.prompt ?? "";
        setFile(null);
        setReuseAudioToken(inputPayload.uploadToken);
        setVisualStyle(selectedStyle);
        setAspectRatio(nextAspect);
        setPrompt(previousPrompt.startsWith(direction) ? previousPrompt.slice(direction.length).trim() : previousPrompt);
        setJob(null);
        const url = new URL(window.location.href);
        url.searchParams.delete("repromptJob");
        window.history.replaceState(window.history.state, "", url);
      } catch {
        setError(dictionary.errors.generic);
      }
    })();
  }, [dictionary, user?.authenticated]);

  useEffect(() => {
    if (!job || terminalStatuses.has(job.status)) return;
    const timer = window.setInterval(() => {
      void fetchMusicVideoJob(job.id).then((updated) => {
        if (updated) setJob(updated);
      });
    }, 3500);
    return () => window.clearInterval(timer);
  }, [job]);

  function selectFile(nextFile: File | undefined) {
    setError(null);
    setJob(null);
    setReuseAudioToken(null);
    if (!nextFile) {
      setFile(null);
      return;
    }
    if (!acceptedExtensions.test(nextFile.name) || (nextFile.type && !nextFile.type.startsWith("audio/"))) {
      setFile(null);
      setError(dictionary.upload.fileTypes);
      return;
    }
    if (nextFile.size > MUSIC_VIDEO_MAX_BYTES) {
      setFile(null);
      setError(dictionary.upload.tooLarge);
      return;
    }
    setFile(nextFile);
  }

  async function createVideo() {
    if ((!file && !reuseAudioToken) || busy || !available) return;
    if (user?.authenticated && estimatedCredits !== null && user.credits < estimatedCredits) {
      setError(dictionary.errors.credits);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const audioToken = reuseAudioToken ?? await uploadMusicAudio(file!);
      const styleText = dictionary.style.options[visualStyle];
      const ratioText = dictionary.aspectRatio.options[aspectRatio];
      const visualDirection = "Create a " + styleText.toLowerCase() + " music video in " + ratioText + " format.";
      const fullPrompt = [visualDirection, prompt.trim()].filter(Boolean).join(" ");
      const created = await submitMusicVideo(audioToken, fullPrompt, aspectRatioValues[aspectRatio]);
      setJob(created);
      setReuseAudioToken(null);
    } catch (caught) {
      const reason = caught instanceof Error ? caught.message : "generic";
      if (reason === "auth") setError(dictionary.errors.auth);
      else if (reason === "credits") setError(dictionary.errors.credits);
      else if (reason === "tooLarge") setError(dictionary.upload.tooLarge);
      else if (reason === "tooLong") setError(dictionary.upload.tooLong);
      else if (reason === "invalid") setError(dictionary.upload.invalid);
      else if (reason === "unavailable") setError(dictionary.errors.unavailable);
      else setError(dictionary.errors.network);
    } finally {
      setBusy(false);
    }
  }

  const running = Boolean(job && !terminalStatuses.has(job.status));
  const estimatedCredits = resolveDisplayedCredits(credits, pricingRules, {
    aspectRatio: aspectRatioValues[aspectRatio],
  });
  const failed = job?.status === "failed" || job?.status === "canceled";
  const statusText = job?.status === "succeeded"
    ? dictionary.status.succeeded
    : failed
      ? dictionary.status.failed
      : job?.status === "processing_output"
        ? dictionary.status.preparing
        : dictionary.status.generating;

  return (
    <section className="relative flex h-full min-h-[600px] flex-col overflow-hidden rounded-xl bg-panel shadow-md lg:min-h-0">
      <div className="scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-transparent min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-6 pt-4">
        <header className="space-y-1">
          <div className="mb-3 flex size-10 items-center justify-center rounded-xl border border-indigo-300/15 bg-indigo-300/5 text-indigo-200">
            <Music2 className="size-5" aria-hidden="true" />
          </div>
          <h1 className="text-3xl font-bold text-neutral-50">{dictionary.title}</h1>
          <p className="text-sm text-neutral-400">{dictionary.description}</p>
        </header>

        {!available ? (
          <p className="rounded-xl border border-amber-200/15 bg-amber-200/5 px-4 py-3 text-sm text-amber-100/80" role="status">
            {dictionary.errors.unavailable}
          </p>
        ) : null}
        {available && estimatedCredits === null ? (
          <p className="rounded-xl border border-amber-200/15 bg-amber-200/5 px-4 py-3 text-sm text-amber-100/80" role="status">
            {dictionary.errors.unavailable}
          </p>
        ) : null}

        <div className="space-y-3">
          <label className="group flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-neutral-700 bg-elevated p-6 text-center transition-colors hover:border-indigo-400/60 hover:bg-indigo-950/10">
            <input className="sr-only" type="file" accept="audio/*,.m4a" onChange={(event) => selectFile(event.target.files?.[0])} />
            <span className="mb-3 rounded-full bg-studio-dark p-3 text-neutral-300 group-hover:text-indigo-300">
              <Upload className="size-6" aria-hidden="true" />
            </span>
            <span className="font-semibold text-neutral-100">{file?.name ?? (reuseAudioToken ? dictionary.upload.reused : dictionary.upload.label)}</span>
            <span className="mt-1 text-xs text-neutral-400">
              {file ? dictionary.upload.size.replace("{size}", formatFileSize(file.size))
                : reuseAudioToken ? dictionary.upload.reused : dictionary.upload.hint}
            </span>
          </label>
          {file || reuseAudioToken ? (
            <button className="text-sm text-neutral-400 underline decoration-white/20 underline-offset-4 hover:text-white" type="button" onClick={() => selectFile(undefined)}>
              {dictionary.upload.remove}
            </button>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-neutral-300">
            {dictionary.style.label}
            <select className="mt-2 h-11 w-full rounded-lg border border-studio-border bg-elevated px-3 text-sm text-neutral-100 outline-none focus:border-indigo-400" value={visualStyle} onChange={(event) => setVisualStyle(event.target.value as VisualStyle)}>
              <option value="cinematic">{dictionary.style.options.cinematic}</option>
              <option value="abstract">{dictionary.style.options.abstract}</option>
              <option value="performance">{dictionary.style.options.performance}</option>
              <option value="animated">{dictionary.style.options.animated}</option>
            </select>
          </label>
          <label className="block text-sm font-medium text-neutral-300">
            {dictionary.aspectRatio.label}
            <select className="mt-2 h-11 w-full rounded-lg border border-studio-border bg-elevated px-3 text-sm text-neutral-100 outline-none focus:border-indigo-400" value={aspectRatio} onChange={(event) => setAspectRatio(event.target.value as AspectRatio)}>
              <option value="portrait">{dictionary.aspectRatio.options.portrait}</option>
              <option value="landscape">{dictionary.aspectRatio.options.landscape}</option>
              <option value="square">{dictionary.aspectRatio.options.square}</option>
            </select>
          </label>
        </div>

        <label className="block text-sm font-medium text-neutral-300" htmlFor="music-video-prompt">
          {dictionary.prompt.label}
          <textarea id="music-video-prompt" className="mt-2 min-h-28 w-full resize-y rounded-xl border border-studio-border bg-elevated px-3 py-3 text-sm text-neutral-100 outline-none placeholder:text-neutral-500 focus:border-indigo-400" maxLength={2000} placeholder={dictionary.prompt.placeholder} value={prompt} onChange={(event) => setPrompt(event.target.value)} />
          <span className="mt-1 block text-xs font-normal text-neutral-500">{dictionary.prompt.hint}</span>
        </label>

        {error ? (
          <div className="rounded-lg border border-rose-300/15 bg-rose-300/5 px-3 py-2.5 text-sm text-rose-100" role="alert">
            {error}
            {error === dictionary.errors.auth ? (
              <Link className="ml-2 underline underline-offset-2" href={buildWorkspacePath("/login", locale) + "?returnTo=" + encodeURIComponent(buildWorkspacePath("/music-video", locale))}>
                {dictionary.errors.loginLink}
              </Link>
            ) : null}
            {error === dictionary.errors.credits ? (
              <Link className="ml-2 underline underline-offset-2" href={buildWorkspacePath("/membership/credits", locale)}>
                {dictionary.errors.creditsLink}
              </Link>
            ) : null}
          </div>
        ) : null}

        {job ? (
          <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-neutral-200" role="status" aria-live="polite">
            {running ? <LoaderCircle className="size-4 animate-spin text-indigo-300" aria-hidden="true" /> : null}
            <span>{failed ? dictionary.status.failed : statusText}</span>
          </div>
        ) : null}
      </div>

      <div className="shrink-0 border-t border-neutral-800/50 bg-panel px-4 py-4">
        <button className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-platform-cta px-5 text-sm font-semibold text-platform-cta-foreground transition hover:bg-platform-cta-hover disabled:cursor-not-allowed disabled:opacity-45" disabled={(!file && !reuseAudioToken) || busy || running || !available || estimatedCredits === null} onClick={() => void createVideo()}>
          {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}
          {busy ? dictionary.cta.uploading : dictionary.cta.generate}
          {estimatedCredits ? <span className="font-medium opacity-70">{dictionary.cta.credits.replace("{credits}", String(estimatedCredits))}</span> : null}
        </button>
      </div>
    </section>
  );
}

function formatFileSize(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

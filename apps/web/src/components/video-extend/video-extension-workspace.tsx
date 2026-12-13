"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, LoaderCircle, Play, Trash2, Upload, Zap } from "lucide-react";
import type { Locale, VideoExtendHomeDictionary } from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { workspaceControlStyles } from "@/components/workspace/workspace-control-styles";
import { buildWorkspacePath } from "@/lib/workspace/paths";
import { resolveDisplayedCredits } from "@/lib/ai-pricing";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";
import {
  fetchVideoExtensionJob,
  fetchVideoExtensionModels,
  submitVideoExtension,
  uploadVideoForExtension,
  type VideoExtensionJob,
  type VideoExtensionModel,
} from "./video-extend-api";

interface VideoExtensionWorkspaceProps {
  locale: Locale;
  dictionary: VideoExtendHomeDictionary;
}

const terminalStatuses = new Set(["succeeded", "failed", "canceled"]);
const allowedVideoTypes = new Set(["video/mp4", "video/webm", "video/quicktime"]);

export function VideoExtensionWorkspace({ locale, dictionary }: VideoExtensionWorkspaceProps) {
  const { data: user } = useUserBootstrap();
  const [models, setModels] = useState<VideoExtensionModel[]>([]);
  const [modelSlug, setModelSlug] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number | null>(null);
  const [extensionSeconds, setExtensionSeconds] = useState<number | null>(null);
  const [resolution, setResolution] = useState("");
  const [aspectRatio, setAspectRatio] = useState("");
  const [prompt, setPrompt] = useState("");
  const [generateAudio, setGenerateAudio] = useState(true);
  const [watermark, setWatermark] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [job, setJob] = useState<VideoExtensionJob | null>(null);
  const [busy, setBusy] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const selectionSequence = useRef(0);

  useEffect(() => {
    let active = true;
    void fetchVideoExtensionModels().then((availableModels) => {
      if (!active) return;
      setModels(availableModels);
      setModelSlug(availableModels[0]?.slug ?? "");
    }).catch(() => {
      if (active) setModels([]);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => () => {
    selectionSequence.current += 1;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const selectedModel = models.find((model) => model.slug === modelSlug) ?? null;
  const selectedDuration = selectedModel?.options.find((option) => option.seconds === extensionSeconds) ?? null;
  const generateAudioValues = selectedModel?.optionValues?.generateAudio;
  const watermarkValues = selectedModel?.optionValues?.watermark;
  const canToggleAudio = Boolean(generateAudioValues?.includes(true) && generateAudioValues.includes(false));
  const canToggleWatermark = Boolean(watermarkValues?.includes(true) && watermarkValues.includes(false));
  const selectedCompatibleOption = Boolean(selectedDuration
    && selectedDuration.resolutions.includes(resolution)
    && selectedDuration.aspectRatios.includes(aspectRatio));
  const sourceCompatible = Boolean(file && selectedModel && videoDuration !== null
    && file.size <= selectedModel.sourceMaxBytes
    && videoDuration <= selectedModel.sourceMaxDurationSeconds);
  const estimatedCredits = selectedModel && selectedDuration
    ? resolveDisplayedCredits(selectedDuration.credits, selectedModel.pricingRules, {
        extensionSeconds: selectedDuration.seconds,
        resolution,
        aspectRatio,
        ...(canToggleAudio ? { generateAudio } : {}),
        ...(canToggleWatermark ? { watermark } : {}),
      })
    : null;

  useEffect(() => {
    if (!selectedModel) return;
    const nextOption = selectedModel.options.find((option) => option.seconds === extensionSeconds) ?? selectedModel.options[0];
    if (!nextOption) return;
    if (nextOption.seconds !== extensionSeconds) setExtensionSeconds(nextOption.seconds);
    if (!nextOption.resolutions.includes(resolution)) setResolution(nextOption.resolutions[0] ?? "");
    if (!nextOption.aspectRatios.includes(aspectRatio)) setAspectRatio(nextOption.aspectRatios[0] ?? "");
  }, [selectedModel, extensionSeconds, resolution, aspectRatio]);

  useEffect(() => {
    if (!job || terminalStatuses.has(job.status)) return;
    const timer = window.setInterval(() => {
      void fetchVideoExtensionJob(job.id).then((updated) => {
        if (updated) setJob(updated);
      });
    }, 3000);
    return () => window.clearInterval(timer);
  }, [job]);

  async function selectVideo(nextFile: File | undefined) {
    const sequence = ++selectionSequence.current;
    setPageError(null);
    setJob(null);
    if (!nextFile) {
      setFile(null);
      setVideoDuration(null);
      setPreviewUrl(null);
      return;
    }
    if (!allowedVideoTypes.has(nextFile.type)) {
      setFile(null);
      setVideoDuration(null);
      setPreviewUrl(null);
      setPageError(dictionary.upload.invalid);
      return;
    }
    if (selectedModel && nextFile.size > selectedModel.sourceMaxBytes) {
      setFile(null);
      setVideoDuration(null);
      setPreviewUrl(null);
      setPageError(dictionary.upload.tooLarge);
      return;
    }

    const nextPreviewUrl = URL.createObjectURL(nextFile);
    try {
      const duration = await readVideoDuration(nextPreviewUrl);
      if (sequence !== selectionSequence.current) {
        URL.revokeObjectURL(nextPreviewUrl);
        return;
      }
      if (selectedModel && duration > selectedModel.sourceMaxDurationSeconds) {
        URL.revokeObjectURL(nextPreviewUrl);
        setFile(null);
        setVideoDuration(null);
        setPreviewUrl(null);
        setPageError(dictionary.upload.tooLong.replace("{seconds}", String(selectedModel.sourceMaxDurationSeconds)));
        return;
      }
      setFile(nextFile);
      setVideoDuration(duration);
      setPreviewUrl(nextPreviewUrl);
    } catch {
      URL.revokeObjectURL(nextPreviewUrl);
      if (sequence !== selectionSequence.current) return;
      setFile(null);
      setVideoDuration(null);
      setPreviewUrl(null);
      setPageError(dictionary.upload.invalid);
    }
  }

  async function extendVideo() {
    if (!file || !selectedModel || !selectedDuration || !selectedCompatibleOption || estimatedCredits === null || busy) return;
    if (user?.authenticated && user.credits < estimatedCredits) {
      setPageError(dictionary.errors.credits);
      return;
    }
    setBusy(true);
    setPageError(null);
    try {
      const uploadToken = await uploadVideoForExtension(file, selectedModel);
      const created = await submitVideoExtension({
        uploadToken,
        modelSlug: selectedModel.slug,
        extensionSeconds: selectedDuration.seconds,
        resolution,
        aspectRatio,
        prompt: prompt.trim(),
        ...(canToggleAudio ? { generateAudio } : {}),
        ...(canToggleWatermark ? { watermark } : {}),
      });
      setJob(created);
    } catch (error) {
      const code = error instanceof Error ? error.message : "generic";
      const messages: Record<string, string> = {
        auth: dictionary.errors.auth,
        credits: dictionary.errors.credits,
        tooLarge: dictionary.upload.tooLarge,
        invalid: dictionary.upload.invalid,
        unavailable: dictionary.errors.unavailable,
        network: dictionary.errors.network,
      };
      setPageError(messages[code] ?? dictionary.errors.generic);
    } finally {
      setBusy(false);
    }
  }

  const isRunning = Boolean(job && !terminalStatuses.has(job.status));
  const statusCopy = job?.status === "failed" || job?.status === "canceled"
    ? dictionary.status.failed
    : job?.status === "validating"
      ? dictionary.status.validating
      : job?.status === "assembling"
        ? dictionary.status.assembling
        : job?.status === "succeeded"
          ? dictionary.status.ready
          : dictionary.status.generating;

  return (
    <section className="relative isolate flex h-full min-h-[600px] flex-col overflow-hidden rounded-xl bg-panel shadow-md lg:min-h-0">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden pb-4 pl-4 pr-0 pt-4">
        <div className="scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-transparent min-h-0 flex-1 space-y-5 overflow-y-auto pr-4">
          <div className="space-y-3">
            <Label className={workspaceControlStyles.label}>{dictionary.model.label}</Label>
            <Select
              value={modelSlug || undefined}
              onValueChange={(value) => {
                setModelSlug(value);
                setExtensionSeconds(null);
                setResolution("");
                setAspectRatio("");
                setJob(null);
              }}
              disabled={!models.length || models.length === 1}
            >
              <SelectTrigger className={workspaceControlStyles.selectTrigger}>
                <SelectValue placeholder={dictionary.model.bestFit}>
                  {selectedModel?.name}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className={workspaceControlStyles.selectContent} position="popper" sideOffset={4}>
                {models.map((model) => (
                  <SelectItem key={model.slug} value={model.slug} className={workspaceControlStyles.selectItem}>
                    <span className="text-base font-semibold text-neutral-50">{model.name}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="min-h-0 space-y-3">
            {!previewUrl ? (
              <label className={cn(workspaceControlStyles.uploadZone, "h-[200px]", workspaceControlStyles.uploadZoneIdle)}>
                <input
                  className="sr-only"
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  aria-label={dictionary.upload.label}
                  onChange={(event) => {
                    const nextFile = event.target.files?.[0];
                    event.target.value = "";
                    void selectVideo(nextFile);
                  }}
                />
                <div className="rounded-full bg-studio-dark p-4">
                  <Upload className="size-7 text-neutral-400" aria-hidden="true" />
                </div>
                <p className={workspaceControlStyles.label}>{dictionary.upload.hint}</p>
              </label>
            ) : (
              <div className="h-[200px] overflow-hidden">
                <div className="group relative h-full w-full overflow-hidden rounded-2xl border border-studio-border bg-neutral-900">
                  <video
                    src={previewUrl}
                    className="size-full bg-black object-contain"
                    controls
                    playsInline
                    aria-label={dictionary.upload.previewAlt}
                  />
                  <div className="absolute left-3 top-3 max-w-[calc(100%-4rem)] truncate rounded-lg border border-white/10 bg-black/60 px-2.5 py-1.5 text-xs text-neutral-200 backdrop-blur">
                    {file?.name} · {formatDuration(videoDuration)}
                  </div>
                  <button
                    type="button"
                    onClick={() => void selectVideo(undefined)}
                    className="absolute right-3 top-3 flex size-8 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-black/60 text-neutral-300 transition-colors hover:bg-black/80 hover:text-red-400"
                    title={dictionary.upload.remove}
                    aria-label={dictionary.upload.remove}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
            {file && selectedModel && !sourceCompatible ? (
              <p className="rounded-lg border border-amber-200/15 bg-amber-200/5 px-3 py-2 text-sm text-amber-100/80" role="status">
                {file.size > selectedModel.sourceMaxBytes
                  ? dictionary.upload.tooLarge
                  : dictionary.upload.tooLong.replace("{seconds}", String(selectedModel.sourceMaxDurationSeconds))}
              </p>
            ) : null}
          </div>

          <div className="space-y-3">
            <Label htmlFor="video-extension-prompt" className={workspaceControlStyles.label}>
              {dictionary.prompt.label}
            </Label>
            <Textarea
              id="video-extension-prompt"
              className={workspaceControlStyles.textarea}
              maxLength={2000}
              rows={4}
              placeholder={dictionary.prompt.placeholder}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
            />
          </div>

          {selectedModel ? (
            <div className="space-y-3">
              <Label className={workspaceControlStyles.label}>{dictionary.duration.label}</Label>
              <div className="flex flex-wrap gap-2">
                {selectedModel.options.map((option) => {
                  const selected = extensionSeconds === option.seconds;
                  return (
                    <button
                      key={option.seconds}
                      type="button"
                      onClick={() => setExtensionSeconds(option.seconds)}
                      className={cn(
                        "relative rounded-full border px-4 py-2 text-sm font-medium transition",
                        selected
                          ? "border-indigo-400 bg-indigo-950/40 text-indigo-300"
                          : "cursor-pointer border-neutral-700 bg-elevated text-neutral-300 hover:border-indigo-500 hover:bg-elevated/80",
                      )}
                    >
                      {dictionary.duration.option.replace("{seconds}", String(option.seconds))}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {selectedDuration ? (
            <div className="space-y-3">
              <Label className={workspaceControlStyles.label}>{dictionary.resolution.label}</Label>
              <div className="flex gap-3">
                {selectedDuration.resolutions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setResolution(item)}
                    className={cn(
                      "flex-1 rounded-lg border px-4 py-3 text-sm font-medium transition",
                      resolution === item
                        ? "border-indigo-400 bg-indigo-950/40 text-indigo-300"
                        : "cursor-pointer border-neutral-700 bg-elevated text-neutral-300 hover:border-indigo-500 hover:bg-elevated/80",
                    )}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="space-y-3 pt-1">
            <button
              type="button"
              onClick={() => setAdvancedOpen((open) => !open)}
              className="flex w-full cursor-pointer items-center justify-between border-t border-neutral-800/50 pt-4 text-base font-semibold text-neutral-50"
              aria-expanded={advancedOpen}
            >
              <span>{dictionary.advanced.title}</span>
              <ChevronDown className={cn("size-5 transition-transform", advancedOpen && "rotate-180")} aria-hidden="true" />
            </button>
            {advancedOpen ? (
              <div className="space-y-4 pt-1">
                {selectedDuration && selectedDuration.aspectRatios.length > 1 ? (
                  <div className="space-y-3">
                    <Label className="text-sm font-medium text-neutral-300">{dictionary.aspectRatio.label}</Label>
                    <div className="flex flex-wrap gap-2">
                      {selectedDuration.aspectRatios.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setAspectRatio(item)}
                          className={cn(
                            "rounded-full border px-4 py-2 text-sm font-medium transition",
                            aspectRatio === item
                              ? "border-indigo-400 bg-indigo-950/40 text-indigo-300"
                              : "cursor-pointer border-neutral-700 bg-elevated text-neutral-300 hover:border-indigo-500 hover:bg-elevated/80",
                          )}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {canToggleAudio ? (
                  <div className="flex items-center justify-between gap-4 py-1">
                    <div className="space-y-1">
                      <Label htmlFor="video-extend-generate-audio" className="cursor-pointer text-sm font-medium text-neutral-300">
                        {dictionary.advanced.generateAudio.label}
                      </Label>
                      <p className="text-xs text-neutral-500">{dictionary.advanced.generateAudio.description}</p>
                    </div>
                    <Switch id="video-extend-generate-audio" checked={generateAudio} onCheckedChange={setGenerateAudio} />
                  </div>
                ) : null}

                {canToggleWatermark ? (
                  <div className="flex items-center justify-between gap-4 py-1">
                    <div className="space-y-1">
                      <Label htmlFor="video-extend-watermark" className="cursor-pointer text-sm font-medium text-neutral-300">
                        {dictionary.advanced.watermark.label}
                      </Label>
                      <p className="text-xs text-neutral-500">{dictionary.advanced.watermark.description}</p>
                    </div>
                    <Switch id="video-extend-watermark" checked={watermark} onCheckedChange={setWatermark} />
                  </div>
                ) : null}

                {!selectedModel || (!canToggleAudio && !canToggleWatermark && (selectedDuration?.aspectRatios.length ?? 0) <= 1) ? (
                  <p className="text-sm text-neutral-400">{dictionary.advanced.empty}</p>
                ) : null}
              </div>
            ) : null}
          </div>

          {job ? (
            <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-neutral-200" role="status" aria-live="polite">
              {isRunning ? <LoaderCircle className="size-4 animate-spin text-indigo-300" aria-hidden="true" /> : null}
              <span>{statusCopy}</span>
            </div>
          ) : null}
        </div>

        <div className="mt-4 shrink-0 space-y-3 border-t border-neutral-800/50 bg-panel pb-1 pr-4 pt-4">
          {pageError ? (
            <div className="rounded-lg border border-rose-300/15 bg-rose-300/5 px-3 py-2.5 text-sm text-rose-100" role="alert">
              {pageError}
              {pageError === dictionary.errors.auth ? (
                <Link className="ml-2 underline underline-offset-2" href={buildWorkspacePath("/login", locale) + "?returnTo=" + encodeURIComponent(buildWorkspacePath("/", locale))}>
                  {dictionary.errors.loginLink}
                </Link>
              ) : null}
              {pageError === dictionary.errors.credits ? (
                <Link className="ml-2 underline underline-offset-2" href={buildWorkspacePath("/membership/credits", locale)}>
                  {dictionary.errors.creditsLink}
                </Link>
              ) : null}
            </div>
          ) : null}
          {estimatedCredits !== null ? (
            <div className="flex items-center gap-2 text-sm text-neutral-300">
              <Zap className="size-4 fill-platform-cta/10 text-platform-cta" aria-hidden="true" />
              <span>{dictionary.cta.cost}: <span className="font-semibold">{estimatedCredits} {dictionary.cta.creditsLabel}</span></span>
            </div>
          ) : null}
          <button
            type="button"
            className={cn(
              "flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-base font-semibold transition-all",
              !sourceCompatible || !selectedModel || !selectedCompatibleOption || estimatedCredits === null || busy || isRunning
                ? "cursor-not-allowed bg-neutral-700 text-neutral-400 opacity-60 hover:bg-neutral-700"
                : "cursor-pointer bg-platform-cta text-platform-cta-foreground hover:bg-platform-cta-hover",
            )}
            disabled={!sourceCompatible || !selectedModel || !selectedCompatibleOption || estimatedCredits === null || busy || isRunning}
            onClick={() => void extendVideo()}
          >
            {busy ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}
            <span>{busy ? dictionary.cta.uploading : dictionary.cta.extend}</span>
          </button>
        </div>
      </div>
    </section>
  );
}

function readVideoDuration(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => Number.isFinite(video.duration) ? resolve(video.duration) : reject(new Error("invalid duration"));
    video.onerror = () => reject(new Error("invalid video"));
    video.src = url;
  });
}

function formatDuration(seconds: number | null): string {
  if (seconds === null) return "";
  const wholeSeconds = Math.ceil(seconds);
  return Math.floor(wholeSeconds / 60) + ":" + String(wholeSeconds % 60).padStart(2, "0");
}

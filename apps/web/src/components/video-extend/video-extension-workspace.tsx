"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown, Crown, Info, LoaderCircle, Play, Trash2, Upload } from "lucide-react";
import type { Locale, VideoExtendHomeDictionary } from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";
import { apiFetch } from "@markless/shared/src/lib/http/client";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { AuthModal } from "@/components/tools/auth-modal";
import { AppUpgradeDialog } from "@/components/pricing/app-upgrade-dialog";
import { workspaceControlStyles } from "@/components/workspace/workspace-control-styles";
import type { WorkspaceJobRow } from "@/components/workspace/workspace-job-types";
import { buildWorkspacePath } from "@/lib/workspace/paths";
import { resolveDisplayedCredits } from "@/lib/ai-pricing";
import { creditsForProviderCost } from "@markless/shared/src/lib/credits/margin-pricing";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";
import { useLocale } from "@/hooks/use-locale";
import {
  fetchVideoExtensionModels,
  preflightVideoExtension,
  submitVideoExtension,
  uploadVideoForExtension,
  VIDEO_EXTEND_REPROMPT_EVENT,
  type VideoExtensionModel,
} from "./video-extend-api";
import { VideoExtensionConfigSkeleton } from "./video-extension-config-skeleton";
import { WorkspaceCreditCostLine } from "@/components/workspace/workspace-credit-cost-line";
import {
  deleteVideoExtensionDraft,
  readVideoExtensionDraft,
  saveVideoExtensionDraft,
  type VideoExtensionDraft,
} from "./video-extension-draft";
import { getVideoExtensionModelFallback, getVideoExtensionModelLogo } from "./video-extension-model-logos";

interface VideoExtensionWorkspaceProps {
  locale: Locale;
  dictionary: VideoExtendHomeDictionary;
}

const allowedVideoTypes = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const defaultGenerateAudio = true;
const defaultWatermark = false;

function formatExtendDurationLabel(dictionary: VideoExtendHomeDictionary, seconds: number): string {
  const template = dictionary.duration.value ?? "{seconds}s";
  return template.replace("{seconds}", String(seconds));
}

export function VideoExtensionWorkspace({ locale, dictionary }: VideoExtensionWorkspaceProps) {
  const { data: user, loading: userLoading } = useUserBootstrap();
  const { dictionary: fullDictionary } = useLocale();
  const [models, setModels] = useState<VideoExtensionModel[]>([]);
  const [modelSlug, setModelSlug] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [retryUploadToken, setRetryUploadToken] = useState<string | null>(null);
  const [retrySourceBytes, setRetrySourceBytes] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number | null>(null);
  const [extensionSeconds, setExtensionSeconds] = useState<number | null>(null);
  const [resolution, setResolution] = useState("");
  const [aspectRatio, setAspectRatio] = useState("");
  const [prompt, setPrompt] = useState("");
  const [publicVisibility, setPublicVisibility] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [modelsReady, setModelsReady] = useState(false);
  const [modelsLoadError, setModelsLoadError] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [creditsGateOpen, setCreditsGateOpen] = useState(false);
  const selectionSequence = useRef(0);
  const resumeAttempted = useRef(false);
  const repromptAttempted = useRef(false);
  const requestKeyRef = useRef<{ key: string; fingerprint: string } | null>(null);

  useEffect(() => {
    void readVideoExtensionDraft().catch(() => undefined);
  }, []);

  useEffect(() => {
    let active = true;
    setModelsReady(false);
    setModelsLoadError(false);
    void fetchVideoExtensionModels()
      .then((availableModels) => {
        if (!active) return;
        setModels(availableModels);
        setModelSlug((current) => {
          if (current && availableModels.some((model) => model.slug === current)) return current;
          return availableModels[0]?.slug ?? "";
        });
        setModelsReady(true);
      })
      .catch(() => {
        if (!active) return;
        setModels([]);
        setModelSlug("");
        setModelsLoadError(true);
        setModelsReady(true);
      });
    return () => { active = false; };
  }, []);

  const applyReprompt = useCallback((jobId: string) => {
    void (async () => {
      try {
        const jobResponse = await apiFetch(`/api/ai/jobs/${encodeURIComponent(jobId)}`, { cache: "no-store" });
        const jobPayload = await jobResponse.json();
        const previous = jobPayload?.job as WorkspaceJobRow | undefined;
        if (!jobResponse.ok || previous?.featureKey !== "video-extend") {
          throw new Error("reprompt-unavailable");
        }
        const input = previous.input;
        const sourceMetadata = input?.sourceMetadata as { durationSeconds?: number } | undefined;
        const model = models.find((item) => item.slug === input?.variantSlug) ?? models[0];
        if (!model || typeof sourceMetadata?.durationSeconds !== "number") throw new Error("reprompt-unavailable");
        const inputResponse = await apiFetch(`/api/ai/jobs/${encodeURIComponent(jobId)}/input?format=video-token&modelSlug=${encodeURIComponent(model.slug)}`, { cache: "no-store" });
        const inputPayload = await inputResponse.json();
        if (!inputResponse.ok || typeof inputPayload?.uploadToken !== "string"
          || typeof inputPayload?.sourceBytes !== "number") throw new Error("reprompt-unavailable");
        const options = input.options ?? {};
        const duration = model.options.find((item) => item.seconds === options.extensionSeconds) ?? model.options[0];
        if (!duration) throw new Error("reprompt-unavailable");
        setFile(null);
        setRetryUploadToken(inputPayload.uploadToken);
        setRetrySourceBytes(inputPayload.sourceBytes);
        setPreviewUrl(`/api/ai/jobs/${encodeURIComponent(jobId)}/input`);
        setVideoDuration(sourceMetadata.durationSeconds);
        setModelSlug(model.slug);
        setExtensionSeconds(duration.seconds);
        setResolution(typeof options.resolution === "string" && duration.resolutions.includes(options.resolution)
          ? options.resolution : duration.resolutions[0] ?? "");
        setAspectRatio(typeof options.aspectRatio === "string" && duration.aspectRatios.includes(options.aspectRatio)
          ? options.aspectRatio : duration.aspectRatios[0] ?? "");
        setPrompt(input.prompt ?? "");
        setPublicVisibility(options.publicVisibility === true);
        const url = new URL(window.location.href);
        url.searchParams.delete("repromptJob");
        window.history.replaceState(window.history.state, "", url);
      } catch {
        setPageError(dictionary.errors.draftUnavailable);
      }
    })();
  }, [dictionary.errors.draftUnavailable, models]);

  // 通过 URL 参数进入（如从 My Creations 页面跳转）
  useEffect(() => {
    if (!modelsReady || userLoading || !user?.authenticated || repromptAttempted.current) return;
    const jobId = new URLSearchParams(window.location.search).get("repromptJob");
    if (!jobId) return;
    repromptAttempted.current = true;
    applyReprompt(jobId);
  }, [applyReprompt, modelsReady, user?.authenticated, userLoading]);

  // 已在首页时（右侧 My Creations 标签）通过事件触发，避免同路由跳转不重新挂载
  useEffect(() => {
    const handler = (event: Event) => {
      const jobId = (event as CustomEvent<string>).detail;
      if (typeof jobId === "string" && jobId) applyReprompt(jobId);
    };
    window.addEventListener(VIDEO_EXTEND_REPROMPT_EVENT, handler);
    return () => window.removeEventListener(VIDEO_EXTEND_REPROMPT_EVENT, handler);
  }, [applyReprompt]);

  useEffect(() => () => {
    selectionSequence.current += 1;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const selectedModel = models.find((model) => model.slug === modelSlug) ?? null;
  const durationSecondsOptions = useMemo(
    () => [...(selectedModel?.options ?? [])].map((option) => option.seconds).sort((left, right) => left - right),
    [selectedModel],
  );
  const durationSliderIndex = useMemo(() => {
    if (durationSecondsOptions.length === 0) return 0;
    const activeSeconds = extensionSeconds ?? durationSecondsOptions[0];
    const index = durationSecondsOptions.indexOf(activeSeconds);
    return index >= 0 ? index : 0;
  }, [durationSecondsOptions, extensionSeconds]);
  const selectedDuration = selectedModel?.options.find((option) => option.seconds === extensionSeconds) ?? null;
  const generateAudioValues = selectedModel?.optionValues?.generateAudio;
  const watermarkValues = selectedModel?.optionValues?.watermark;
  const canToggleAudio = Boolean(generateAudioValues?.includes(true) && generateAudioValues.includes(false));
  const canToggleWatermark = Boolean(watermarkValues?.includes(true) && watermarkValues.includes(false));
  const canUsePublicVisibility = user?.subscription?.status === "active";
  const upgradeHref = buildWorkspacePath("/pricing", locale);
  const selectedCompatibleOption = Boolean(selectedDuration
    && selectedDuration.resolutions.includes(resolution)
    && selectedDuration.aspectRatios.includes(aspectRatio));
  const sourceCompatible = Boolean(selectedModel && videoDuration !== null && (
    (file && file.size <= selectedModel.sourceMaxBytes
      && (!selectedModel.sourceContentTypes?.length || selectedModel.sourceContentTypes.includes(file.type))
      && videoDuration >= selectedModel.sourceMinDurationSeconds
      && videoDuration <= selectedModel.sourceMaxDurationSeconds)
    || (retryUploadToken && retrySourceBytes !== null && retrySourceBytes <= selectedModel.sourceMaxBytes
      && videoDuration >= selectedModel.sourceMinDurationSeconds
      && videoDuration <= selectedModel.sourceMaxDurationSeconds)
  ));
  const estimatedCredits = selectedModel && selectedDuration
    ? selectedModel.billingDuration === 'output_video'
      ? selectedModel.providerCostPerSecondUsd && videoDuration !== null
        ? creditsForProviderCost((videoDuration + selectedDuration.seconds) * selectedModel.providerCostPerSecondUsd)
        : null
      : selectedModel.billingDuration === 'extension_plus_source'
        ? (() => {
          const rate = selectedModel.providerCostPerSecondUsdByResolution?.[resolution];
          const sourceMultiplier = selectedModel.sourceVideoCostMultiplier;
          return rate && sourceMultiplier !== undefined && videoDuration !== null
            ? creditsForProviderCost(rate * (selectedDuration.seconds + videoDuration * sourceMultiplier))
            : null;
        })()
        : resolveDisplayedCredits(selectedDuration.credits, selectedModel.pricingRules, {
        extensionSeconds: selectedDuration.seconds,
        resolution,
        aspectRatio,
        ...(canToggleAudio ? { generateAudio: defaultGenerateAudio } : {}),
        ...(canToggleWatermark ? { watermark: defaultWatermark } : {}),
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

  async function selectVideo(nextFile: File | undefined) {
    const sequence = ++selectionSequence.current;
    requestKeyRef.current = null;
    setRetryUploadToken(null);
    setRetrySourceBytes(null);
    setPageError(null);
    if (!nextFile) {
      void deleteVideoExtensionDraft().catch(() => undefined);
      setFile(null);
      setVideoDuration(null);
      setPreviewUrl(null);
      return;
    }
    const acceptedTypes = selectedModel?.sourceContentTypes?.length
      ? new Set(selectedModel.sourceContentTypes)
      : allowedVideoTypes
    if (!acceptedTypes.has(nextFile.type)) {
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
      if (selectedModel && duration < selectedModel.sourceMinDurationSeconds) {
        URL.revokeObjectURL(nextPreviewUrl);
        setFile(null);
        setVideoDuration(null);
        setPreviewUrl(null);
        setPageError(dictionary.upload.invalid);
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

  const runExtension = useCallback(async (input: {
    file: File;
    model: VideoExtensionModel;
    extensionSeconds: number;
    sourceDurationSeconds: number;
    resolution: string;
    aspectRatio: string;
    prompt: string;
    publicVisibility: boolean;
    requestKey?: string;
  }) => {
    const option = input.model.options.find((item) => item.seconds === input.extensionSeconds);
    if (!option) {
      setPageError(dictionary.errors.generic);
      return;
    }
    setBusy(true);
    setPageError(null);
    const requestFingerprint = JSON.stringify({
      file: [input.file.name, input.file.size, input.file.lastModified],
      model: input.model.slug,
      extensionSeconds: input.extensionSeconds,
      resolution: input.resolution,
      aspectRatio: input.aspectRatio,
      prompt: input.prompt,
      publicVisibility: input.publicVisibility,
    });
    const requestKey = input.requestKey
      ?? (requestKeyRef.current?.fingerprint === requestFingerprint ? requestKeyRef.current.key : null)
      ?? crypto.randomUUID().replaceAll("-", "");
    requestKeyRef.current = { key: requestKey, fingerprint: requestFingerprint };

    // 上传是最耗时的网络步骤，不等积分预检返回就立刻开始；预检不通过时再取消上传
    const uploadController = new AbortController();
    const uploadPromise = uploadVideoForExtension(input.file, input.model, { signal: uploadController.signal });
    void uploadPromise.catch(() => undefined);
    try {
      const preflight = await preflightVideoExtension({
        modelSlug: input.model.slug,
        extensionSeconds: option.seconds,
        ...(input.model.billingDuration !== 'extension'
          ? { sourceDurationSeconds: input.sourceDurationSeconds }
          : {}),
        resolution: input.resolution,
        aspectRatio: input.aspectRatio,
        ...(input.model.optionValues?.generateAudio?.includes(true) && input.model.optionValues.generateAudio.includes(false)
          ? { generateAudio: defaultGenerateAudio }
          : {}),
        ...(input.model.optionValues?.watermark?.includes(true) && input.model.optionValues.watermark.includes(false)
          ? { watermark: defaultWatermark }
          : {}),
        ...(user?.subscription?.status === "active" && input.publicVisibility ? { publicVisibility: true } : {}),
      });
      if (!preflight.sufficient) {
        uploadController.abort();
        requestKeyRef.current = null;
        void deleteVideoExtensionDraft().catch(() => undefined);
        setCreditsGateOpen(true);
        setBusy(false);
        return;
      }
      if (preflight.activeLimitReached) {
        uploadController.abort();
        requestKeyRef.current = null;
        setPageError(dictionary.errors.tooManyActive);
        setBusy(false);
        return;
      }
    } catch (error) {
      uploadController.abort();
      const code = error instanceof Error ? error.message : "generic";
      if (code === "auth") {
        await saveVideoExtensionDraft({
          file: input.file,
          modelSlug: input.model.slug,
          extensionSeconds: input.extensionSeconds,
          resolution: input.resolution,
          aspectRatio: input.aspectRatio,
          prompt: input.prompt,
          publicVisibility: input.publicVisibility,
          requestKey: input.requestKey ?? crypto.randomUUID().replaceAll("-", ""),
        }).catch(() => undefined);
        localStorage.setItem("oauth-callback-target", JSON.stringify({
          url: window.location.href,
          timestamp: Date.now(),
        }));
        setAuthMode("signin");
        setAuthModalOpen(true);
        setBusy(false);
        return;
      }
      setPageError(code === "network" ? dictionary.errors.network : dictionary.errors.generic);
      setBusy(false);
      return;
    }
    try {
      const uploadToken = await uploadPromise;
      await submitVideoExtension({
        uploadToken,
        requestKey,
        modelSlug: input.model.slug,
        extensionSeconds: input.extensionSeconds,
        resolution: input.resolution,
        aspectRatio: input.aspectRatio,
        prompt: input.prompt.trim(),
        ...(input.model.optionValues?.generateAudio?.includes(true) && input.model.optionValues.generateAudio.includes(false)
          ? { generateAudio: defaultGenerateAudio }
          : {}),
        ...(input.model.optionValues?.watermark?.includes(true) && input.model.optionValues.watermark.includes(false)
          ? { watermark: defaultWatermark }
          : {}),
        ...(user?.subscription?.status === "active" && input.publicVisibility ? { publicVisibility: true } : {}),
      });
      requestKeyRef.current = null;
      await deleteVideoExtensionDraft().catch(() => undefined);
    } catch (error) {
      const code = error instanceof Error ? error.message : "generic";
      if (code === "auth") {
        await saveVideoExtensionDraft({
          file: input.file,
          modelSlug: input.model.slug,
          extensionSeconds: input.extensionSeconds,
          resolution: input.resolution,
          aspectRatio: input.aspectRatio,
          prompt: input.prompt,
          publicVisibility: input.publicVisibility,
          requestKey,
        }).catch(() => undefined);
        localStorage.setItem("oauth-callback-target", JSON.stringify({
          url: window.location.href,
          timestamp: Date.now(),
        }));
        setAuthMode("signin");
        setAuthModalOpen(true);
      }
      if (code === "credits") {
        setCreditsGateOpen(true);
        return;
      }
      const messages: Record<string, string> = {
        auth: dictionary.errors.auth,
        tooLarge: dictionary.upload.tooLarge,
        invalid: dictionary.upload.invalid,
        unavailable: dictionary.errors.unavailable,
        network: dictionary.errors.network,
        rateLimited: dictionary.errors.network,
        tooManyActive: dictionary.errors.tooManyActive,
        moderation_denied: dictionary.errors.moderationDenied ?? "Your prompt was flagged as violating content policy. Please revise and try again.",
      };
      setPageError(messages[code] ?? dictionary.errors.generic);
    } finally {
      setBusy(false);
    }
  }, [dictionary, user?.subscription?.status]);

  async function extendVideo() {
    if ((!file && !retryUploadToken) || !selectedModel || !selectedDuration || !selectedCompatibleOption
      || estimatedCredits === null || busy || userLoading) return;
    if (!user?.authenticated) {
      if (!file) return;
      try {
        const requestKey = crypto.randomUUID().replaceAll("-", "");
        await saveVideoExtensionDraft({
          file,
          modelSlug: selectedModel.slug,
          extensionSeconds: selectedDuration.seconds,
          resolution,
          aspectRatio,
          prompt,
          publicVisibility,
          requestKey,
        });
        localStorage.setItem("oauth-callback-target", JSON.stringify({
          url: window.location.href,
          timestamp: Date.now(),
        }));
        setAuthMode("signin");
        setAuthModalOpen(true);
      } catch {
        setPageError(dictionary.errors.draftUnavailable);
      }
      return;
    }
    if (retryUploadToken) {
      setBusy(true);
      try {
        const preflight = await preflightVideoExtension({
          modelSlug: selectedModel.slug,
          extensionSeconds: selectedDuration.seconds,
          ...(selectedModel.billingDuration !== 'extension' && videoDuration !== null
            ? { sourceDurationSeconds: videoDuration }
            : {}),
          resolution,
          aspectRatio,
          ...(canToggleAudio ? { generateAudio: defaultGenerateAudio } : {}),
          ...(canToggleWatermark ? { watermark: defaultWatermark } : {}),
          ...(canUsePublicVisibility && publicVisibility ? { publicVisibility: true } : {}),
        });
        if (!preflight.sufficient) {
          setCreditsGateOpen(true);
          return;
        }
        if (preflight.activeLimitReached) {
          setPageError(dictionary.errors.tooManyActive);
          return;
        }
        await submitVideoExtension({
          uploadToken: retryUploadToken,
          modelSlug: selectedModel.slug,
          extensionSeconds: selectedDuration.seconds,
          resolution,
          aspectRatio,
          prompt: prompt.trim(),
          ...(canToggleAudio ? { generateAudio: defaultGenerateAudio } : {}),
          ...(canToggleWatermark ? { watermark: defaultWatermark } : {}),
          ...(canUsePublicVisibility && publicVisibility ? { publicVisibility: true } : {}),
        });
        setRetryUploadToken(null);
      } catch (error) {
        const code = error instanceof Error ? error.message : "generic";
        setPageError(code === "credits" ? dictionary.errors.credits
          : code === "tooManyActive" ? dictionary.errors.tooManyActive
          : code === "network" || code === "rateLimited" ? dictionary.errors.network
          : dictionary.errors.generic);
      } finally {
        setBusy(false);
      }
      return;
    }
    await runExtension({
      file,
      model: selectedModel,
      extensionSeconds: selectedDuration.seconds,
      sourceDurationSeconds: videoDuration ?? 0,
      resolution,
      aspectRatio,
      prompt,
      publicVisibility,
    });
  }

  useEffect(() => {
    if (!modelsReady || userLoading || !user?.authenticated || resumeAttempted.current) return;
    if (new URLSearchParams(window.location.search).has("repromptJob")) return;
    resumeAttempted.current = true;
    void (async () => {
      let draft: VideoExtensionDraft | null;
      try {
        draft = await readVideoExtensionDraft();
      } catch {
        setPageError(dictionary.errors.draftUnavailable);
        return;
      }
      if (!draft) return;
      const model = models.find((item) => item.slug === draft.modelSlug);
      if (!model) {
        await deleteVideoExtensionDraft().catch(() => undefined);
        setPageError(dictionary.errors.unavailable);
        return;
      }
      const preview = URL.createObjectURL(draft.file);
      try {
        const duration = await readVideoDuration(preview);
        if (duration > model.sourceMaxDurationSeconds || draft.file.size > model.sourceMaxBytes) {
          URL.revokeObjectURL(preview);
          await deleteVideoExtensionDraft().catch(() => undefined);
          setPageError(duration > model.sourceMaxDurationSeconds
            ? dictionary.upload.tooLong.replace("{seconds}", String(model.sourceMaxDurationSeconds))
            : dictionary.upload.tooLarge);
          return;
        }
        setFile(draft.file);
        setPreviewUrl(preview);
        setVideoDuration(duration);
        setModelSlug(draft.modelSlug);
        setExtensionSeconds(draft.extensionSeconds);
        setResolution(draft.resolution);
        setAspectRatio(draft.aspectRatio);
        setPrompt(draft.prompt);
        setPublicVisibility(draft.publicVisibility);
        await runExtension({ ...draft, model, sourceDurationSeconds: duration });
      } catch {
        URL.revokeObjectURL(preview);
        await deleteVideoExtensionDraft().catch(() => undefined);
        setPageError(dictionary.upload.invalid);
      }
    })();
  }, [dictionary, models, modelsReady, runExtension, user?.authenticated, user?.credits, user?.subscription?.status, userLoading]);

  return (
    <section className="relative isolate flex h-full min-h-[600px] flex-col overflow-hidden rounded-xl bg-panel shadow-md lg:min-h-0">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden pb-4 pl-4 pr-0 pt-4">
        <div className="scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-transparent min-h-0 flex-1 space-y-5 overflow-y-auto pr-4">
          {!modelsReady ? (
            <VideoExtensionConfigSkeleton loadingLabel={dictionary.model.loading} variant="model" />
          ) : models.length === 0 ? (
            <div className="space-y-3" role="status">
              <Label className={workspaceControlStyles.label}>{dictionary.model.label}</Label>
              <p className="rounded-2xl border border-neutral-700 bg-elevated px-4 py-3 text-sm text-neutral-400">
                {modelsLoadError ? dictionary.errors.network : dictionary.upload.unavailable}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <Label className={workspaceControlStyles.label}>{dictionary.model.label}</Label>
              <Select
                value={modelSlug || undefined}
                onValueChange={(value) => {
                  setModelSlug(value);
                  setExtensionSeconds(null);
                  setResolution("");
                  setAspectRatio("");
                }}
                disabled={models.length <= 1}
              >
                <SelectTrigger className={cn(workspaceControlStyles.selectTrigger, "h-12 rounded-2xl text-base")}>
                  <SelectValue placeholder={dictionary.model.bestFit}>
                    {selectedModel ? (
                      <span className="flex min-w-0 items-center gap-2.5">
                        <ModelLogo model={selectedModel} size="sm" />
                        <span className="truncate text-sm font-medium text-neutral-50">{selectedModel.name}</span>
                      </span>
                    ) : null}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent
                  className="m-2 max-h-[500px] overflow-y-auto rounded-2xl border border-white/5 bg-slate-950/95 text-neutral-50 shadow-2xl backdrop-blur-xl"
                  position="popper"
                  sideOffset={4}
                >
                  {models.map((model) => (
                    <SelectItem
                      key={model.slug}
                      value={model.slug}
                      className="my-1 cursor-pointer rounded-xl py-3 focus:bg-indigo-950/20 focus:text-indigo-300"
                    >
                      <span className="flex min-w-0 flex-col gap-1.5">
                        <span className="flex min-w-0 items-center gap-2.5">
                          <ModelLogo model={model} size="md" />
                          <span className="truncate text-base font-semibold text-neutral-50">{model.name}</span>
                        </span>
                        {dictionary.model.descriptions[model.slug] ? (
                          <span className="line-clamp-2 whitespace-normal pl-9 text-xs leading-relaxed text-neutral-400">
                            {dictionary.model.descriptions[model.slug]}
                          </span>
                        ) : null}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="min-h-0 space-y-3">
            {!previewUrl ? (
              <label className={cn(workspaceControlStyles.uploadZone, "h-[200px]", workspaceControlStyles.uploadZoneIdle)}>
                <input
                  className="sr-only"
                  type="file"
                  accept={selectedModel?.sourceContentTypes?.join(",") || "video/mp4,video/webm,video/quicktime"}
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
                  : videoDuration !== null && videoDuration > selectedModel.sourceMaxDurationSeconds
                    ? dictionary.upload.tooLong.replace("{seconds}", String(selectedModel.sourceMaxDurationSeconds))
                    : dictionary.upload.invalid}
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

          {!modelsReady ? (
            <VideoExtensionConfigSkeleton loadingLabel={dictionary.model.loading} variant="durationResolution" />
          ) : (
            <>
              {selectedModel && durationSecondsOptions.length > 0 ? (
                <div className="space-y-3">
                  <Label className="text-sm font-medium text-neutral-400">{dictionary.duration.label}</Label>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-1.5 gap-y-2">
                    <Slider
                      aria-label={dictionary.duration.label}
                      aria-valuetext={formatExtendDurationLabel(
                        dictionary,
                        durationSecondsOptions[durationSliderIndex] ?? durationSecondsOptions[0],
                      )}
                      min={0}
                      max={Math.max(0, durationSecondsOptions.length - 1)}
                      step={1}
                      value={[durationSliderIndex]}
                      onValueChange={(values) => {
                        const nextIndex = values[0];
                        const nextSeconds = durationSecondsOptions[nextIndex];
                        if (typeof nextSeconds === "number") setExtensionSeconds(nextSeconds);
                      }}
                      className={cn(
                        "col-start-1 row-start-1 w-full cursor-pointer px-0.5",
                        "[&_[data-slot=slider-track]]:h-1 [&_[data-slot=slider-track]]:bg-neutral-600",
                        "[&_[data-slot=slider-range]]:bg-white",
                        "[&_[data-slot=slider-thumb]]:block [&_[data-slot=slider-thumb]]:h-5 [&_[data-slot=slider-thumb]]:w-2.5",
                        "[&_[data-slot=slider-thumb]]:cursor-grab [&_[data-slot=slider-thumb]]:rounded-full",
                        "[&_[data-slot=slider-thumb]]:border-0 [&_[data-slot=slider-thumb]]:bg-white",
                        "[&_[data-slot=slider-thumb]]:shadow-md [&_[data-slot=slider-thumb]]:active:cursor-grabbing",
                        "[&_[data-slot=slider-thumb]]:hover:ring-0 [&_[data-slot=slider-thumb]]:focus-visible:ring-2",
                        "[&_[data-slot=slider-thumb]]:focus-visible:ring-white/30",
                      )}
                    />
                    <span className="col-start-2 row-start-1 w-auto min-w-0 shrink-0 self-center text-right text-sm font-normal tabular-nums leading-none text-neutral-400">
                      {formatExtendDurationLabel(
                        dictionary,
                        durationSecondsOptions[durationSliderIndex] ?? durationSecondsOptions[0],
                      )}
                    </span>
                    <div className="col-start-1 row-start-2 flex justify-between px-0.5 text-xs font-medium text-neutral-500">
                      <span>{formatExtendDurationLabel(dictionary, durationSecondsOptions[0])}</span>
                      <span>
                        {formatExtendDurationLabel(
                          dictionary,
                          durationSecondsOptions[durationSecondsOptions.length - 1],
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              ) : null}

              {selectedDuration && selectedDuration.resolutions.length > 1 ? (
                <div className="flex gap-3" role="group" aria-label={dictionary.resolution.label}>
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
                      aria-pressed={resolution === item}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              ) : null}

              {selectedDuration && selectedDuration.aspectRatios.length > 1 ? (
                <div className="space-y-3">
                  <Label className={workspaceControlStyles.label}>{dictionary.aspectRatio.label}</Label>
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
                  <div className="flex items-center justify-between gap-4 py-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Label
                        htmlFor="video-extend-public-visibility"
                        className="cursor-pointer text-sm font-medium text-neutral-300"
                      >
                        {dictionary.advanced.publicVisibility.label}
                      </Label>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-500 transition-colors hover:text-neutral-300"
                            aria-label={dictionary.advanced.publicVisibility.info}
                          >
                            <Info className="size-3.5" aria-hidden="true" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="top">{dictionary.advanced.publicVisibility.info}</TooltipContent>
                      </Tooltip>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {!canUsePublicVisibility ? (
                        <Link
                          href={upgradeHref}
                          className="inline-flex size-8 items-center justify-center rounded-full text-amber-500 transition-colors hover:bg-amber-500/10 hover:text-amber-400"
                          aria-label={dictionary.advanced.publicVisibility.upgradeAria}
                        >
                          <Crown className="size-4" aria-hidden="true" />
                        </Link>
                      ) : null}
                      <Switch
                        id="video-extend-public-visibility"
                        checked={canUsePublicVisibility ? publicVisibility : false}
                        onCheckedChange={setPublicVisibility}
                        disabled={!canUsePublicVisibility}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </>
          )}
        </div>

        <div className="mt-4 shrink-0 space-y-3 border-t border-neutral-800/50 bg-panel pb-1 pr-4 pt-4">
          {!modelsReady ? (
            <VideoExtensionConfigSkeleton loadingLabel={dictionary.model.loading} variant="footer" />
          ) : (
            <>
              {pageError ? (
                <div className="rounded-lg border border-rose-300/15 bg-rose-300/5 px-3 py-2.5 text-sm text-rose-100" role="alert">
                  {pageError}
                </div>
              ) : null}
              <WorkspaceCreditCostLine
                costLabel={dictionary.creditInfo.cost}
                creditsLabel={dictionary.creditInfo.credits}
                amount={estimatedCredits}
              />
              <button
                type="button"
                className={cn(
                  "flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-base font-semibold transition-all",
                  !sourceCompatible || !selectedModel || !selectedCompatibleOption || estimatedCredits === null || userLoading || busy
                    ? "cursor-not-allowed bg-neutral-700 text-neutral-400 opacity-60 hover:bg-neutral-700"
                    : "cursor-pointer bg-platform-cta text-platform-cta-foreground hover:bg-platform-cta-hover",
                )}
                disabled={!sourceCompatible || !selectedModel || !selectedCompatibleOption || estimatedCredits === null || userLoading || busy}
                onClick={() => void extendVideo()}
              >
                {busy ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}
                <span>{dictionary.cta.extend}</span>
              </button>
            </>
          )}
        </div>
      </div>
      <AuthModal
        open={authModalOpen}
        onOpenChange={setAuthModalOpen}
        mode={authMode}
        onModeChange={setAuthMode}
        locale={locale}
        dictionary={fullDictionary.tools.authModal}
      />
      <AppUpgradeDialog
        open={creditsGateOpen}
        onOpenChange={setCreditsGateOpen}
        defaultTab="creditPacks"
        entrySurface="video_extend_credits_gate"
      />
    </section>
  );
}

function ModelLogo({ model, size }: { model: VideoExtensionModel; size: "sm" | "md" }) {
  const logo = model.logo ?? getVideoExtensionModelLogo(model.slug);
  const dimension = size === "md" ? "size-7" : "size-6";

  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full shadow-sm",
        dimension,
        logo ? "bg-neutral-950" : "bg-gradient-to-br from-indigo-500 to-cyan-500",
      )}
      aria-hidden="true"
    >
      {logo ? (
        <Image src={logo} alt="" fill sizes={size === "md" ? "28px" : "24px"} className="scale-90 object-contain" unoptimized />
      ) : (
        <span className="text-xs font-bold text-white">{getVideoExtensionModelFallback(model.name)}</span>
      )}
    </span>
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

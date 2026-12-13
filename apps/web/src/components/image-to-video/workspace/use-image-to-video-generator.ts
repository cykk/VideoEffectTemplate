"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AuthModalDictionary, ImageToVideoHomeDictionary } from "@markless/shared/src/i18n/types";
import { getActiveImageToVideoModels, findModelVersion } from "@/config/ai-models";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";
import type { WorkspaceJobRow } from "@/components/workspace/workspace-job-types";
import { resolveDisplayedCredits } from "@/lib/ai-pricing";
import { createRequestKey, readResumeParams, stripResumeParams } from "@/components/home/raindance/lib/draft";
import { fillTemplate, type CreditPackInfo } from "@/components/home/raindance/lib/format";
import { PhotoError, preparePhoto } from "@/components/home/raindance/lib/image-prepare";
import {
  buildImageToVideoResumePath,
  readImageToVideoDraft,
  writeImageToVideoDraft,
} from "@/components/image-to-video/lib/draft";
import {
  type ImageToVideoConfig,
  UploadError,
  fetchImageToVideoConfig,
  fetchImageToVideoJob,
  fetchJobInputToken,
  fetchPlaybackUrl,
  isTerminalStatus,
  photoPreviewUrl,
  submitImageToVideoJob,
  uploadPhoto,
  videoDownloadUrl,
  type ImageToVideoJob,
} from "@/components/image-to-video/lib/image-to-video-api";

export type SlotStatus = "empty" | "processing" | "uploading" | "ready";
export type Slot = { status: SlotStatus; token: string | null; preview: string | null; remote: boolean };
export type Phase = "edit" | "submitting" | "running" | "done" | "failed";
export type ErrorKey = keyof ImageToVideoHomeDictionary["generator"]["errors"];

const POLL_INTERVAL_MS = 3000;
const MAX_POLL_FAILURES = 10;
const PAYMENT_POLL_ATTEMPTS = 20;
const PAYMENT_POLL_INTERVAL_MS = 2500;
const PROMPT_MAX = 2000;

const emptySlot = (): Slot => ({ status: "empty", token: null, preview: null, remote: false });

function durationToSeconds(label: string): number {
  const match = /^(\d+)\s*s$/i.exec(label.trim());
  return match ? Number(match[1]) : 5;
}

export interface UseImageToVideoGeneratorOptions {
  dictionary: ImageToVideoHomeDictionary;
  resumeBase: string;
}

export function useImageToVideoGenerator({ dictionary, resumeBase }: UseImageToVideoGeneratorOptions) {
  const copy = dictionary.generator;
  const { data: user, isFetched, reload } = useUserBootstrap();
  const authenticated = Boolean(user?.authenticated);
  const credits = user?.credits ?? 0;

  const [config, setConfig] = useState<ImageToVideoConfig | null>(null);
  const [slot, setSlot] = useState<Slot>(emptySlot());
  const [prompt, setPrompt] = useState("");
  const [variantSlug, setVariantSlug] = useState<string | null>(null);
  const [durationLabel, setDurationLabel] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<string | null>(null);
  const [croppedRatio, setCroppedRatio] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("edit");
  const [gate, setGate] = useState<"auth" | "credits" | null>(null);
  const [errorKey, setErrorKey] = useState<ErrorKey | null>(null);
  const [slotError, setSlotError] = useState<ErrorKey | null>(null);
  const [job, setJob] = useState<ImageToVideoJob | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [paymentWait, setPaymentWait] = useState<"idle" | "confirming" | "pending">("idle");
  const [hydrated, setHydrated] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const requestKeyRef = useRef<string | null>(null);
  const uploadSeqRef = useRef(0);
  const blobUrlRef = useRef<string | null>(null);
  const autoStartRef = useRef(false);
  const fromPaymentRef = useRef(false);
  const restoredJobIdRef = useRef<string | null>(null);
  const paymentPollingRef = useRef(false);
  const slotRef = useRef(slot);
  slotRef.current = slot;
  const promptRef = useRef(prompt);
  promptRef.current = prompt;

  const imageToken = slot.status === "ready" ? slot.token : null;
  const busyUploading = slot.status === "processing" || slot.status === "uploading";
  const promptReady = prompt.trim().length > 0;
  const formReady = Boolean(imageToken && promptReady);

  const availableVariantSlugs = useMemo(() => {
    const fromServer = new Set((config?.variants ?? []).map((item) => item.slug));
    return getActiveImageToVideoModels(config?.models ?? [])
      .flatMap((family) => family.versions.map((version) => version.slug))
      .filter((slug) => fromServer.size === 0 || fromServer.has(slug));
  }, [config?.models, config?.variants]);

  const activeVersion = useMemo(() => {
    const slug = variantSlug ?? config?.defaultVariant ?? availableVariantSlugs[0] ?? null;
    if (!slug) return null;
    return findModelVersion(slug, config?.models ?? []);
  }, [variantSlug, config?.defaultVariant, availableVariantSlugs, config?.models]);

  const cost = useMemo(() => {
    const slug = variantSlug ?? config?.defaultVariant;
    if (slug && config?.variants) {
      const match = config.variants.find((item) => item.slug === slug);
      if (match) return resolveDisplayedCredits(match.credits, match.pricingRules, {
        ...(durationLabel ? { duration: durationToSeconds(durationLabel) } : {}),
        ...(aspectRatio ? { aspect_ratio: aspectRatio } : {}),
      });
    }
    return resolveDisplayedCredits(config?.baseCredits, config?.pricingRules, {
      ...(durationLabel ? { duration: durationToSeconds(durationLabel) } : {}),
      ...(aspectRatio ? { aspect_ratio: aspectRatio } : {}),
    });
  }, [variantSlug, config, durationLabel, aspectRatio]);

  const resumePath = buildImageToVideoResumePath(imageToken, resumeBase);

  const releaseBlob = () => {
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    blobUrlRef.current = null;
  };

  useEffect(() => {
    const draft = readImageToVideoDraft();
    const resume = readResumeParams();
    const tokenFromUrl = resume?.tokens[0] ?? null;
    const restoredToken = tokenFromUrl || draft.imageToken;
    requestKeyRef.current = draft.requestKey;
    restoredJobIdRef.current = draft.jobId;
    autoStartRef.current = Boolean(resume?.autoStart);
    fromPaymentRef.current = Boolean(resume?.fromPayment);

    setPrompt(draft.prompt);
    setVariantSlug(draft.variantSlug);
    setDurationLabel(draft.durationLabel);
    setAspectRatio(draft.aspectRatio);
    setSlot(
      restoredToken
        ? { status: "ready", token: restoredToken, preview: photoPreviewUrl(restoredToken), remote: true }
        : emptySlot(),
    );
    stripResumeParams();
    setHydrated(true);

    let active = true;
    void fetchImageToVideoConfig().then((value) => {
      if (active) setConfig(value);
    });
    return () => {
      active = false;
      releaseBlob();
    };
  }, []);

  useEffect(() => {
    if (!config) return;
    const defaultSlug = config.defaultVariant ?? availableVariantSlugs[0] ?? null;
    if (!variantSlug && defaultSlug) setVariantSlug(defaultSlug);
  }, [config, variantSlug, availableVariantSlugs]);

  useEffect(() => {
    if (!activeVersion) return;
    const version = activeVersion.version;
    if (!durationLabel || !version.durations.includes(durationLabel)) {
      setDurationLabel(version.durations[0] ?? null);
    }
    if (!aspectRatio || !version.aspectRatios.includes(aspectRatio)) {
      setAspectRatio(version.aspectRatios[0] ?? null);
    }
  }, [activeVersion, durationLabel, aspectRatio]);

  useEffect(() => {
    if (!hydrated) return;
    writeImageToVideoDraft({
      imageToken,
      prompt,
      variantSlug,
      durationLabel,
      aspectRatio,
      requestKey: requestKeyRef.current,
      jobId: job?.id ?? null,
    });
  }, [hydrated, imageToken, prompt, variantSlug, durationLabel, aspectRatio, job?.id]);

  const handleFile = async (file: File | undefined, cropped: string | null = null) => {
    if (!file) return;
    const seq = ++uploadSeqRef.current;
    const stale = () => uploadSeqRef.current !== seq;
    setSlotError(null);
    setErrorKey(null);
    setCroppedRatio(cropped);
    releaseBlob();
    requestKeyRef.current = null;
    setSlot({ status: "processing", token: null, preview: null, remote: false });
    try {
      const blob = await preparePhoto(file);
      if (stale()) return;
      const preview = URL.createObjectURL(blob);
      blobUrlRef.current = preview;
      setSlot({ status: "uploading", token: null, preview, remote: false });
      const { token } = await uploadPhoto(blob);
      if (stale()) return;
      setSlot({ status: "ready", token, preview, remote: false });
    } catch (error) {
      if (stale()) return;
      releaseBlob();
      setSlot(emptySlot());
      let key: ErrorKey = "generic";
      if (error instanceof PhotoError) key = error.code as ErrorKey;
      else if (error instanceof UploadError) key = error.code === "invalid" ? "decode" : (error.code as ErrorKey);
      setSlotError(key);
    }
  };

  const clearSlot = useCallback(() => {
    uploadSeqRef.current++;
    releaseBlob();
    requestKeyRef.current = null;
    setSlot(emptySlot());
    setSlotError(null);
    setCroppedRatio(null);
  }, []);

  /** 裁剪确认：dataURL → File，重新走「处理 + 上传」流程，并同步所选比例。 */
  const handleCrop = async (data: { croppedImage: string; aspectRatio: string }) => {
    const match = /^data:(.*?);base64,(.*)$/.exec(data.croppedImage);
    if (!match) return;
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
    const file = new File([bytes], "cropped.jpg", { type: match[1] || "image/jpeg" });
    if (activeVersion?.version.aspectRatios.includes(data.aspectRatio)) setAspectRatio(data.aspectRatio);
    await handleFile(file, data.aspectRatio);
  };

  const finishJob = useCallback(
    async (next: ImageToVideoJob) => {
      setJob(next);
      if (next.status === "succeeded") {
        let url: string | null = null;
        for (let attempt = 0; attempt < 3 && !url; attempt++) {
          url = await fetchPlaybackUrl(next.id);
          if (!url) await new Promise((resolve) => setTimeout(resolve, 1500));
        }
        if (!url) {
          setErrorKey("status");
          setPhase("running");
          return;
        }
        setVideoUrl(url);
        setPhase("done");
      } else {
        setPhase("failed");
      }
      void reload();
    },
    [reload],
  );

  const applyJob = useCallback(
    (next: ImageToVideoJob) => {
      setJob(next);
      if (isTerminalStatus(next.status)) void finishJob(next);
      else setPhase("running");
    },
    [finishJob],
  );

  const buildOptions = (): Record<string, string | number | boolean> => {
    const options: Record<string, string | number | boolean> = {};
    if (durationLabel) options.duration = durationToSeconds(durationLabel);
    if (aspectRatio) options.aspect_ratio = aspectRatio;
    return options;
  };

  const submit = useCallback(async () => {
    const currentSlot = slotRef.current;
    const token = currentSlot.status === "ready" ? currentSlot.token : null;
    const trimmedPrompt = promptRef.current.trim();
    if (!token || !trimmedPrompt) return;
    const slug = variantSlug ?? config?.defaultVariant;
    if (!slug) {
      setErrorKey("unavailable");
      return;
    }
    if (!requestKeyRef.current) requestKeyRef.current = createRequestKey();
    writeImageToVideoDraft({
      imageToken: token,
      prompt: trimmedPrompt,
      variantSlug: slug,
      durationLabel,
      aspectRatio,
      requestKey: requestKeyRef.current,
      jobId: null,
    });
    setPhase("submitting");
    setErrorKey(null);
    setNotice(null);
    setVideoUrl(null);
    const result = await submitImageToVideoJob(
      requestKeyRef.current,
      trimmedPrompt,
      token,
      slug,
      buildOptions(),
    );
    if ("job" in result) {
      applyJob(result.job);
      void reload();
      return;
    }
    setPhase("edit");
    const { reason } = result;
    if (reason === "auth") setGate("auth");
    else if (reason === "credits") {
      void reload();
      setGate("credits");
    } else if (reason === "invalid") {
      clearSlot();
      setErrorKey("invalid");
    } else if (reason === "unavailable") setErrorKey("unavailable");
    else setErrorKey("generic");
  }, [applyJob, reload, clearSlot, variantSlug, config?.defaultVariant, durationLabel, aspectRatio]);

  const focusUpload = () => {
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    inputRef.current?.click();
  };

  const handleGenerate = () => {
    if (!imageToken) {
      focusUpload();
      return;
    }
    if (!prompt.trim()) {
      setErrorKey("promptRequired");
      return;
    }
    if (isFetched && !authenticated) {
      setGate("auth");
      return;
    }
    if (authenticated && cost !== null && credits < cost) {
      setGate("credits");
      return;
    }
    void submit();
  };

  const resetForAnother = useCallback(() => {
    setJob(null);
    setVideoUrl(null);
    setErrorKey(null);
    setNotice(null);
    setPhase("edit");
    requestKeyRef.current = null;
  }, []);

  /** 任务卡「Reprompt / Try again」：把该任务的提示词、模型、时长、比例与原图回填到表单。 */
  const prefillFromJob = useCallback(
    async (row: WorkspaceJobRow) => {
      if (!(phase === "edit" || phase === "failed" || phase === "done")) return;
      const stored = row.input;
      resetForAnother();
      setPrompt((stored?.prompt ?? "").slice(0, PROMPT_MAX));
      if (stored?.variantSlug && findModelVersion(stored.variantSlug, config?.models ?? [])) setVariantSlug(stored.variantSlug);
      const seconds = stored?.options?.duration;
      if (typeof seconds === "number" || typeof seconds === "string") setDurationLabel(`${seconds}s`.replace(/ss$/, "s"));
      const ratio = stored?.options?.aspect_ratio;
      if (typeof ratio === "string") setAspectRatio(ratio);
      rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      const token = await fetchJobInputToken(row.id);
      if (!token) return;
      uploadSeqRef.current++;
      releaseBlob();
      setCroppedRatio(null);
      setSlotError(null);
      setSlot({ status: "ready", token, preview: photoPreviewUrl(token), remote: true });
    },
    [phase, resetForAnother],
  );

  const handleRetry = () => {
    resetForAnother();
    window.setTimeout(handleGenerate, 0);
  };

  useEffect(() => {
    if (!autoStartRef.current || !hydrated || !isFetched || !config) return;
    if (!formReady) {
      autoStartRef.current = false;
      return;
    }
    if (!authenticated) {
      autoStartRef.current = false;
      return;
    }
    if (cost === null || credits >= cost) {
      autoStartRef.current = false;
      void submit();
      return;
    }
    if (fromPaymentRef.current) {
      if (paymentPollingRef.current) return;
      paymentPollingRef.current = true;
      setPaymentWait("confirming");
      void (async () => {
        for (let attempt = 0; attempt < PAYMENT_POLL_ATTEMPTS; attempt++) {
          const result = await reload();
          if ((result.data?.credits ?? 0) >= (cost ?? 0)) {
            autoStartRef.current = false;
            setPaymentWait("idle");
            void submit();
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, PAYMENT_POLL_INTERVAL_MS));
        }
        autoStartRef.current = false;
        setPaymentWait("pending");
      })();
      return;
    }
    autoStartRef.current = false;
    setGate("credits");
  }, [hydrated, isFetched, config, formReady, authenticated, credits, cost, submit, reload]);

  useEffect(() => {
    if (!hydrated || !isFetched || !authenticated || !restoredJobIdRef.current) return;
    const id = restoredJobIdRef.current;
    restoredJobIdRef.current = null;
    void fetchImageToVideoJob(id).then((restored) => {
      if (restored) applyJob(restored);
    });
  }, [hydrated, isFetched, authenticated, applyJob]);

  useEffect(() => {
    if (phase !== "running" || !job || isTerminalStatus(job.status)) return;
    let failures = 0;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      const latest = await fetchImageToVideoJob(job.id);
      if (cancelled) return;
      if (!latest) {
        if (++failures >= MAX_POLL_FAILURES) {
          window.clearInterval(timer);
          setErrorKey("status");
        }
        return;
      }
      failures = 0;
      if (isTerminalStatus(latest.status)) {
        window.clearInterval(timer);
        void finishJob(latest);
      }
    }, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [phase, job, finishJob]);

  const handleSave = async () => {
    if (!job || !videoUrl) return;
    setSaving(true);
    setNotice(null);
    try {
      const blob = await (await fetch(videoUrl)).blob();
      const file = new File([blob], "image-to-video.mp4", { type: blob.type || "video/mp4" });
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
      window.location.assign(videoDownloadUrl(job.id));
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setNotice(copy.result.shareFailed);
      window.location.assign(videoDownloadUrl(job.id));
    } finally {
      setSaving(false);
    }
  };

  const handlePromptChange = (value: string) => {
    setPrompt(value.slice(0, PROMPT_MAX));
    if (errorKey === "promptRequired") setErrorKey(null);
  };

  const isIos = typeof navigator !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent);
  const editable = phase === "edit" || phase === "failed";
  const unavailable = config !== null && (!config.available
    || Boolean(activeVersion && durationLabel && aspectRatio && cost === null));
  const showCta = phase === "edit" || phase === "submitting" || phase === "failed" || phase === "done";
  const ctaBusy = phase === "submitting" || paymentWait === "confirming";

  const ctaLabel = (() => {
    if (paymentWait === "confirming") return dictionary.gates.credits.confirming;
    if (phase === "submitting") return copy.cta.submitting;
    if (busyUploading) return copy.cta.preparing;
    if (phase === "failed") return copy.cta.retry;
    return cost ? fillTemplate(copy.cta.generateWithCredits, { credits: cost }) : copy.cta.generate;
  })();

  const hint = formReady
    ? copy.hint.ready
    : !imageToken
      ? copy.hint.needImage
      : copy.hint.needPrompt;

  const isGenerateDisabled = ctaBusy || busyUploading || unavailable || cost === null || !imageToken || !promptReady;
  const ratioMismatch = Boolean(croppedRatio && aspectRatio && croppedRatio !== aspectRatio);

  const modelFamilies = useMemo(() => {
    const allowed = new Set(availableVariantSlugs);
    return getActiveImageToVideoModels(config?.models ?? [])
      .map((family) => ({
        ...family,
        versions: family.versions.filter((version) => allowed.has(version.slug)),
      }))
      .filter((family) => family.versions.length > 0);
  }, [availableVariantSlugs, config?.models]);

  return {
    rootRef,
    inputRef,
    dictionary,
    copy,
    slot,
    slotError,
    prompt,
    variantSlug,
    durationLabel,
    aspectRatio,
    modelFamilies,
    activeVersion,
    phase,
    gate,
    setGate,
    errorKey,
    job,
    videoUrl,
    saving,
    notice,
    paymentWait,
    authenticated,
    isFetched,
    credits,
    cost,
    resumePath,
    formReady,
    busyUploading,
    unavailable,
    editable,
    showCta,
    ctaBusy,
    ctaLabel,
    hint,
    isGenerateDisabled,
    isIos,
    setVariantSlug,
    setDurationLabel,
    setAspectRatio,
    handlePromptChange,
    handleFile,
    handleCrop,
    prefillFromJob,
    ratioMismatch,
    clearSlot,
    handleGenerate,
    handleRetry,
    resetForAnother,
    handleSave,
    fillTemplate,
  };
}

export type ImageToVideoGeneratorController = ReturnType<typeof useImageToVideoGenerator>;

export type { AuthModalDictionary, CreditPackInfo };

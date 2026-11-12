"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AuthModalDictionary, RaindanceHomeDictionary } from "@markless/shared/src/i18n/types";
import { useUserBootstrap } from "@/hooks/use-user-bootstrap";
import {
  type Draft,
  buildResumePath,
  createRequestKey,
  readDraft,
  readResumeParams,
  stripResumeParams,
  writeDraft,
} from "@/components/home/raindance/lib/draft";
import { fillTemplate, type CreditPackInfo } from "@/components/home/raindance/lib/format";
import { PhotoError, preparePhoto } from "@/components/home/raindance/lib/image-prepare";
import {
  type RaindanceConfig,
  type RaindanceJob,
  UploadError,
  fetchPlaybackUrl,
  fetchRaindanceConfig,
  fetchRaindanceJob,
  isTerminalStatus,
  photoPreviewUrl,
  submitRaindanceJob,
  uploadPhoto,
  videoDownloadUrl,
} from "@/components/home/raindance/lib/raindance-api";
import { trackRaindance } from "@/components/home/raindance/lib/track";

export type SlotStatus = "empty" | "processing" | "uploading" | "ready";
export type Slot = { status: SlotStatus; token: string | null; preview: string | null; remote: boolean };
export type Phase = "edit" | "submitting" | "running" | "done" | "failed";
export type ErrorKey = keyof RaindanceHomeDictionary["generator"]["errors"];

const POLL_INTERVAL_MS = 3000;
const MAX_POLL_FAILURES = 10;
const PAYMENT_POLL_ATTEMPTS = 20;
const PAYMENT_POLL_INTERVAL_MS = 2500;

const emptySlot = (): Slot => ({ status: "empty", token: null, preview: null, remote: false });

export interface UseRaindanceGeneratorOptions {
  dictionary: RaindanceHomeDictionary;
  resumeBase: string;
}

export function useRaindanceGenerator({ dictionary, resumeBase }: UseRaindanceGeneratorOptions) {
  const copy = dictionary.generator;
  const { data: user, isFetched, reload } = useUserBootstrap();
  const authenticated = Boolean(user?.authenticated);
  const credits = user?.credits ?? 0;

  const [config, setConfig] = useState<RaindanceConfig | null>(null);
  const [slots, setSlots] = useState<[Slot, Slot]>([emptySlot(), emptySlot()]);
  const [phase, setPhase] = useState<Phase>("edit");
  const [gate, setGate] = useState<"auth" | "credits" | null>(null);
  const [errorKey, setErrorKey] = useState<ErrorKey | null>(null);
  const [slotErrors, setSlotErrors] = useState<[ErrorKey | null, ErrorKey | null]>([null, null]);
  const [job, setJob] = useState<RaindanceJob | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [paymentWait, setPaymentWait] = useState<"idle" | "confirming" | "pending">("idle");
  const [hydrated, setHydrated] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([null, null]);
  const requestKeyRef = useRef<string | null>(null);
  const uploadSeqRef = useRef([0, 0]);
  const blobUrlsRef = useRef<Array<string | null>>([null, null]);
  const autoStartRef = useRef(false);
  const fromPaymentRef = useRef(false);
  const restoredJobIdRef = useRef<string | null>(null);
  const paymentPollingRef = useRef(false);
  const slotsRef = useRef(slots);
  slotsRef.current = slots;

  const tokens: [string | null, string | null] = [
    slots[0].status === "ready" ? slots[0].token : null,
    slots[1].status === "ready" ? slots[1].token : null,
  ];
  const bothReady = Boolean(tokens[0] && tokens[1]);
  const busyUploading = slots.some((slot) => slot.status === "processing" || slot.status === "uploading");
  const cost = config?.credits ?? null;
  const resumePath = buildResumePath(
    tokens.filter((token): token is string => Boolean(token)),
    resumeBase,
  );

  const releaseBlob = (index: number) => {
    const url = blobUrlsRef.current[index];
    if (url) URL.revokeObjectURL(url);
    blobUrlsRef.current[index] = null;
  };

  const patchSlot = (index: number, next: Slot) =>
    setSlots((current) => (index === 0 ? [next, current[1]] : [current[0], next]));

  const patchSlotError = (index: number, value: ErrorKey | null) =>
    setSlotErrors((current) => (index === 0 ? [value, current[1]] : [current[0], value]));

  useEffect(() => {
    const resume = readResumeParams();
    const draft = readDraft();
    const fromUrl = Boolean(resume && (resume.tokens[0] || resume.tokens[1]));
    const restoredTokens = fromUrl ? resume!.tokens : draft.tokens;
    const sameSet = restoredTokens[0] === draft.tokens[0] && restoredTokens[1] === draft.tokens[1];
    requestKeyRef.current = sameSet ? draft.requestKey : null;
    restoredJobIdRef.current = sameSet ? draft.jobId : null;
    autoStartRef.current = Boolean(resume?.autoStart);
    fromPaymentRef.current = Boolean(resume?.fromPayment);

    setSlots(
      restoredTokens.map((token) =>
        token ? { status: "ready", token, preview: photoPreviewUrl(token), remote: true } : emptySlot(),
      ) as [Slot, Slot],
    );
    stripResumeParams();
    setHydrated(true);

    let active = true;
    void fetchRaindanceConfig().then((value) => {
      if (active) setConfig(value);
    });
    const blobUrls = blobUrlsRef.current;
    return () => {
      active = false;
      blobUrls.forEach((url) => url && URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const draft: Draft = { tokens, requestKey: requestKeyRef.current, jobId: job?.id ?? null };
    writeDraft(draft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, tokens[0], tokens[1], job?.id]);

  const handleFile = async (index: number, file: File | undefined) => {
    if (!file) return;
    const seq = ++uploadSeqRef.current[index];
    const stale = () => uploadSeqRef.current[index] !== seq;
    patchSlotError(index, null);
    setErrorKey(null);
    releaseBlob(index);
    requestKeyRef.current = null;
    patchSlot(index, { status: "processing", token: null, preview: null, remote: false });
    try {
      const blob = await preparePhoto(file);
      if (stale()) return;
      const preview = URL.createObjectURL(blob);
      blobUrlsRef.current[index] = preview;
      patchSlot(index, { status: "uploading", token: null, preview, remote: false });
      const { token } = await uploadPhoto(blob);
      if (stale()) return;
      patchSlot(index, { status: "ready", token, preview, remote: false });
      trackRaindance(index === 0 ? "raindance_select_photo_1" : "raindance_select_photo_2");
    } catch (error) {
      if (stale()) return;
      releaseBlob(index);
      patchSlot(index, emptySlot());
      let key: ErrorKey = "generic";
      if (error instanceof PhotoError) key = error.code;
      else if (error instanceof UploadError) key = error.code === "invalid" ? "decode" : error.code;
      patchSlotError(index, key);
    }
  };

  const clearSlot = useCallback((index: number) => {
    uploadSeqRef.current[index]++;
    releaseBlob(index);
    requestKeyRef.current = null;
    patchSlot(index, emptySlot());
    patchSlotError(index, null);
  }, []);

  const finishJob = useCallback(
    async (next: RaindanceJob) => {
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
        trackRaindance("raindance_generation_success");
      } else {
        setPhase("failed");
        trackRaindance("raindance_generation_failed");
      }
      void reload();
    },
    [reload],
  );

  const applyJob = useCallback(
    (next: RaindanceJob) => {
      setJob(next);
      if (isTerminalStatus(next.status)) void finishJob(next);
      else setPhase("running");
    },
    [finishJob],
  );

  const submit = useCallback(async () => {
    const [first, second] = slotsRef.current.map((slot) => (slot.status === "ready" ? slot.token : null));
    if (!first || !second) return;
    if (!requestKeyRef.current) requestKeyRef.current = createRequestKey();
    writeDraft({ tokens: [first, second], requestKey: requestKeyRef.current, jobId: null });
    setPhase("submitting");
    setErrorKey(null);
    setNotice(null);
    setVideoUrl(null);
    trackRaindance("raindance_generation_start");
    const result = await submitRaindanceJob(requestKeyRef.current, [first, second]);
    if ("job" in result) {
      applyJob(result.job);
      void reload();
      return;
    }
    const { reason } = result;
    setPhase("edit");
    if (reason === "auth") setGate("auth");
    else if (reason === "credits") {
      void reload();
      setGate("credits");
    } else if (reason === "invalid") {
      clearSlot(0);
      clearSlot(1);
      setErrorKey("invalid");
    } else if (reason === "unavailable") setErrorKey("unavailable");
    else setErrorKey("generic");
  }, [applyJob, reload, clearSlot]);

  const focusFirstEmptySlot = () => {
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    const index = slotsRef.current.findIndex((slot) => slot.status === "empty");
    inputRefs.current[index === -1 ? 0 : index]?.click();
  };

  const handleGenerate = () => {
    if (!bothReady) {
      focusFirstEmptySlot();
      return;
    }
    trackRaindance("raindance_click_generate");
    if (isFetched && !authenticated) {
      setGate("auth");
      return;
    }
    if (authenticated && cost !== null && credits < cost) {
      setGate("credits");
      trackRaindance("raindance_credits_view");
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

  const handleRetry = () => {
    resetForAnother();
    window.setTimeout(handleGenerate, 0);
  };

  useEffect(() => {
    if (!autoStartRef.current || !hydrated || !isFetched || !config) return;
    if (!bothReady) {
      autoStartRef.current = false;
      return;
    }
    if (!authenticated) {
      autoStartRef.current = false;
      return;
    }
    if (cost === null || credits >= cost) {
      autoStartRef.current = false;
      trackRaindance("raindance_auth_success");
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
          if ((result.data?.credits ?? 0) >= cost) {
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
    trackRaindance("raindance_credits_view");
  }, [hydrated, isFetched, config, bothReady, authenticated, credits, cost, submit, reload]);

  useEffect(() => {
    if (!hydrated || !isFetched || !authenticated || !restoredJobIdRef.current) return;
    const id = restoredJobIdRef.current;
    restoredJobIdRef.current = null;
    void fetchRaindanceJob(id).then((restored) => {
      if (restored) applyJob(restored);
    });
  }, [hydrated, isFetched, authenticated, applyJob]);

  useEffect(() => {
    if (phase !== "running" || !job || isTerminalStatus(job.status)) return;
    let failures = 0;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      const latest = await fetchRaindanceJob(job.id);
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
    trackRaindance("raindance_download", { method: "save" });
    setSaving(true);
    setNotice(null);
    try {
      const blob = await (await fetch(videoUrl)).blob();
      const file = new File([blob], "raindance.mp4", { type: blob.type || "video/mp4" });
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

  const isIos = typeof navigator !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent);
  const editable = phase === "edit" || phase === "failed";
  const unavailable = config !== null && !config.available;
  const showCta = phase === "edit" || phase === "submitting" || phase === "failed" || phase === "done";
  const ctaBusy = phase === "submitting" || paymentWait === "confirming";

  const ctaLabel = (() => {
    if (paymentWait === "confirming") return dictionary.gates.credits.confirming;
    if (phase === "submitting") return copy.cta.submitting;
    if (busyUploading) return copy.cta.preparing;
    if (phase === "failed") return copy.cta.retry;
    return cost ? fillTemplate(copy.cta.generateWithCredits, { credits: cost }) : copy.cta.generate;
  })();

  const hint = bothReady ? copy.hint.ready : slots.some((slot) => slot.status !== "empty") ? copy.hint.needOne : copy.hint.needBoth;
  const labels = [copy.slots.first, copy.slots.second];

  const isGenerateDisabled = ctaBusy || busyUploading || unavailable;

  return {
    rootRef,
    inputRefs,
    dictionary,
    copy,
    slots,
    slotErrors,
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
    bothReady,
    busyUploading,
    unavailable,
    editable,
    showCta,
    ctaBusy,
    ctaLabel,
    hint,
    labels,
    isGenerateDisabled,
    isIos,
    handleFile,
    clearSlot,
    handleGenerate,
    handleRetry,
    resetForAnother,
    handleSave,
    fillTemplate,
  };
}

export type RaindanceGeneratorController = ReturnType<typeof useRaindanceGenerator>;

export type { AuthModalDictionary, CreditPackInfo };

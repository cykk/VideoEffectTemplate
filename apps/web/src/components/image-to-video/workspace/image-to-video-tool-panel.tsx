"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Crop,
  Loader2,
  LoaderCircle,
  Play,
  Trash2,
  Upload,
  ZoomIn,
  Zap,
} from "lucide-react";
import type {
  ImageCropModalDictionary,
  ImageToVideoWorkspaceInterfaceDictionary,
} from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";
import type { ModelFamily } from "@/config/ai-models";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { workspaceControlStyles } from "@/components/workspace/workspace-control-styles";
import { WorkspaceImageCropModal } from "@/components/workspace/workspace-image-crop-modal";
import { WorkspaceImageLightbox } from "@/components/workspace/workspace-image-lightbox";
import type { ImageToVideoGeneratorController } from "./use-image-to-video-generator";

interface ImageToVideoToolPanelProps {
  iface: ImageToVideoWorkspaceInterfaceDictionary;
  cropDictionary: ImageCropModalDictionary;
  termsHref: string;
  controller: ImageToVideoGeneratorController;
}

const PRIORITY_RATIOS = ["16:9", "9:16", "1:1", "4:3", "3:4"];
const COLLAPSED_RATIO_COUNT = 5;

function ModelLogo({ logo, name, size }: { logo: ModelFamily["logo"]; name: string; size: "sm" | "md" }) {
  const dimension = size === "sm" ? "h-6 w-6" : "h-7 w-7";
  return (
    <div className={cn("relative flex-shrink-0", dimension)}>
      <div
        className={cn(
          "absolute inset-0 flex items-center justify-center overflow-hidden rounded-full bg-gradient-to-br shadow-sm",
          logo.gradient,
        )}
      >
        {logo.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo.image} alt={name} className="size-full scale-90 object-contain" />
        ) : (
          <span className="text-xs font-bold text-white">{logo.initial ?? name.slice(0, 1)}</span>
        )}
      </div>
    </div>
  );
}

export function ImageToVideoToolPanel({ iface, cropDictionary, termsHref, controller }: ImageToVideoToolPanelProps) {
  const {
    rootRef,
    inputRef,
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
    errorKey,
    unavailable,
    editable,
    showCta,
    ctaBusy,
    busyUploading,
    cost,
    paymentWait,
    ratioMismatch,
    isGenerateDisabled,
    setVariantSlug,
    setDurationLabel,
    setAspectRatio,
    handlePromptChange,
    handleFile,
    handleCrop,
    clearSlot,
    handleGenerate,
    handleRetry,
  } = controller;

  const inputId = "image-to-video-ws-photo";
  const working = slot.status === "processing" || slot.status === "uploading";
  const [isDragActive, setIsDragActive] = useState(false);
  const [showCropModal, setShowCropModal] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [ratiosExpanded, setRatiosExpanded] = useState(false);

  const activeFamily = useMemo(
    () => modelFamilies.find((family) => family.versions.some((version) => version.slug === variantSlug)) ?? null,
    [modelFamilies, variantSlug],
  );
  const durations = activeVersion?.version.durations ?? [];
  const sortedRatios = useMemo(() => {
    const ratios = activeVersion?.version.aspectRatios ?? [];
    return [...ratios].sort((a, b) => {
      const aPriority = PRIORITY_RATIOS.includes(a);
      const bPriority = PRIORITY_RATIOS.includes(b);
      if (aPriority && !bPriority) return -1;
      if (!aPriority && bPriority) return 1;
      return 0;
    });
  }, [activeVersion]);
  const visibleRatios =
    ratiosExpanded || (aspectRatio && sortedRatios.indexOf(aspectRatio) >= COLLAPSED_RATIO_COUNT)
      ? sortedRatios
      : sortedRatios.slice(0, COLLAPSED_RATIO_COUNT);
  const interactive = editable && !unavailable;

  const handleDrop = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragActive(false);
    if (!interactive) return;
    const file = event.dataTransfer.files?.[0];
    if (file && /^image\/(jpeg|png|webp)$/.test(file.type)) void handleFile(file);
  };

  return (
    <section
      ref={rootRef}
      className="relative isolate flex h-full flex-col overflow-hidden rounded-xl bg-panel shadow-md"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden pb-4 pl-4 pr-0 pt-4">
        <div className="scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-transparent min-h-0 flex-1 space-y-5 overflow-y-auto pr-4">
          <h1 className="text-3xl font-bold text-neutral-50">{iface.title}</h1>

          <div className="space-y-3">
            <Label className={workspaceControlStyles.label}>{iface.labels.model}</Label>
            <Select
              value={activeFamily?.slug ?? undefined}
              onValueChange={(value) => {
                const family = modelFamilies.find((item) => item.slug === value);
                const next =
                  family?.versions.find((version) => version.slug === family.defaultVersionSlug) ??
                  family?.versions[0];
                if (next) setVariantSlug(next.slug);
              }}
              disabled={!interactive}
            >
              <SelectTrigger className={workspaceControlStyles.selectTrigger}>
                <SelectValue placeholder={iface.model.placeholder}>
                  {activeFamily ? (
                    <div className="flex items-center gap-2.5">
                      <ModelLogo logo={activeFamily.logo} name={activeFamily.name} size="sm" />
                      <span className="truncate text-sm font-medium">{activeFamily.name}</span>
                    </div>
                  ) : null}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className={workspaceControlStyles.selectContent} position="popper" sideOffset={4}>
                {modelFamilies.map((family) => (
                  <SelectItem key={family.slug} value={family.slug} className={workspaceControlStyles.selectItem}>
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-2.5">
                        <ModelLogo logo={family.logo} name={family.name} size="md" />
                        <span className="truncate text-base font-semibold text-neutral-50">{family.name}</span>
                      </div>
                      <span className="line-clamp-2 text-xs leading-relaxed text-neutral-400">
                        {iface.model.descriptions.families[family.slug] || family.name}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {activeFamily && activeFamily.versions.length > 1 ? (
            <div className="space-y-3">
              <Label className={workspaceControlStyles.label}>{iface.labels.modelVersion}</Label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {activeFamily.versions.map((version) => {
                  const selected = variantSlug === version.slug;
                  return (
                    <button
                      key={version.slug}
                      type="button"
                      disabled={!interactive}
                      onClick={() => setVariantSlug(version.slug)}
                      className={cn(
                        "relative flex cursor-pointer flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all",
                        selected
                          ? "border-indigo-400 bg-indigo-950/20"
                          : "border-neutral-700 bg-elevated hover:border-indigo-500 hover:bg-indigo-950/10",
                      )}
                    >
                      <div className="absolute right-3 top-3">
                        <div
                          className={cn(
                            "flex h-6 w-6 items-center justify-center rounded-full transition-all",
                            selected ? "bg-indigo-500" : "bg-neutral-600",
                          )}
                        >
                          {selected ? (
                            <svg
                              className="h-4 w-4 text-white"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              aria-hidden="true"
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 pr-8">
                        <ModelLogo logo={activeFamily.logo} name={activeFamily.name} size="sm" />
                        <h3 className="text-base font-semibold text-neutral-50">{version.name}</h3>
                      </div>
                      <p className="text-sm leading-relaxed text-neutral-400">
                        {iface.model.descriptions.versions[version.slug] || version.name}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="min-h-0 space-y-3">
            <Label className={workspaceControlStyles.label}>{iface.labels.image}</Label>
            {!slot.preview ? (
              <label
                htmlFor={inputId}
                onDragEnter={(event) => {
                  event.preventDefault();
                  if (interactive) setIsDragActive(true);
                }}
                onDragOver={(event) => event.preventDefault()}
                onDragLeave={() => setIsDragActive(false)}
                onDrop={handleDrop}
                className={cn(
                  "block h-[200px] cursor-pointer rounded-2xl border-2 border-dashed bg-elevated p-8 text-center transition-all",
                  !interactive
                    ? workspaceControlStyles.uploadZoneDisabled
                    : isDragActive
                      ? workspaceControlStyles.uploadZoneActive
                      : workspaceControlStyles.uploadZoneIdle,
                )}
              >
                <input
                  ref={inputRef}
                  id={inputId}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={!interactive}
                  aria-label={copy.slot.add}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    void handleFile(file);
                  }}
                />
                <div className="flex flex-col items-center gap-3">
                  <div className="rounded-full bg-studio-dark p-4">
                    <Upload className="h-7 w-7 text-neutral-400" aria-hidden="true" />
                  </div>
                  <p className="text-base font-semibold text-neutral-50">
                    {isDragActive ? iface.upload.dragDrop : iface.upload.clickUpload}
                  </p>
                </div>
              </label>
            ) : (
              <div className="h-[200px] flex-shrink-0 overflow-hidden">
                <div className="group relative h-full w-full overflow-hidden rounded-2xl border border-studio-border bg-neutral-800">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slot.preview}
                    alt={iface.upload.previewAlt}
                    className="size-full object-contain transition-transform duration-300 group-hover:scale-105"
                    onError={() => {
                      if (slot.remote) clearSlot();
                    }}
                  />
                  <div className="absolute inset-0 bg-black/0 transition-all duration-300 group-hover:bg-black/40" />
                  {interactive && !working ? (
                    <div className="absolute inset-x-0 bottom-4 flex translate-y-3 justify-center opacity-0 transition-all duration-500 ease-out group-hover:translate-y-0 group-hover:opacity-100">
                      <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/60 px-2 py-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.5)] backdrop-blur-xl">
                        {!slot.remote ? (
                          <button
                            type="button"
                            onClick={() => setShowCropModal(true)}
                            className="group/btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-all hover:-translate-y-0.5 hover:scale-110 hover:bg-white/10 active:scale-95"
                            title={iface.upload.crop}
                            aria-label={iface.upload.crop}
                          >
                            <Crop className="h-4 w-4 text-neutral-400 transition-colors group-hover/btn:text-platform-cta" />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setShowPreview(true)}
                          className="group/btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-all hover:-translate-y-0.5 hover:scale-110 hover:bg-white/10 active:scale-95"
                          title={iface.upload.zoom}
                          aria-label={iface.upload.zoom}
                        >
                          <ZoomIn className="h-4 w-4 text-neutral-400 transition-colors group-hover/btn:text-platform-cta" />
                        </button>
                        <button
                          type="button"
                          onClick={() => clearSlot()}
                          className="group/btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-all hover:-translate-y-0.5 hover:scale-110 hover:bg-white/10 active:scale-95"
                          title={iface.upload.remove}
                          aria-label={iface.upload.remove}
                        >
                          <Trash2 className="h-4 w-4 text-neutral-400 transition-colors group-hover/btn:text-red-400" />
                        </button>
                      </div>
                    </div>
                  ) : null}
                  {working ? (
                    <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50 text-xs font-medium text-white">
                      <LoaderCircle className="size-6 animate-spin" aria-hidden="true" />
                      {slot.status === "processing" ? copy.slot.processing : copy.slot.uploading}
                    </span>
                  ) : null}
                </div>
              </div>
            )}
            {slotError ? (
              <p role="alert" className="text-xs text-red-400">
                {copy.errors[slotError]}
              </p>
            ) : null}
          </div>

          <div className="space-y-3">
            <Label htmlFor="image-to-video-prompt" className={workspaceControlStyles.label}>
              {iface.labels.prompt}
            </Label>
            <Textarea
              id="image-to-video-prompt"
              value={prompt}
              onChange={(event) => handlePromptChange(event.target.value)}
              placeholder={iface.prompt.placeholder}
              disabled={!interactive}
              rows={4}
              className={workspaceControlStyles.textarea}
            />
          </div>

          {durations.length > 0 ? (
            <div className="space-y-3">
              <Label className={workspaceControlStyles.label}>{iface.labels.duration}</Label>
              <div className="flex flex-wrap gap-2">
                {durations.map((option) => {
                  const selected = durationLabel === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={!interactive}
                      onClick={() => setDurationLabel(option)}
                      className={cn(
                        "relative rounded-full border px-4 py-2 text-sm font-medium transition",
                        selected
                          ? "border-indigo-400 bg-indigo-950/40 text-indigo-300"
                          : "cursor-pointer border-neutral-700 bg-elevated text-neutral-300 hover:border-indigo-500 hover:bg-elevated/80",
                      )}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {sortedRatios.length > 0 ? (
            <div className="space-y-3">
              <Label className={workspaceControlStyles.label}>{iface.labels.aspectRatio}</Label>
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
                {visibleRatios.map((ratio) => {
                  const [w, h] = ratio.split(":").map(Number);
                  const selected = aspectRatio === ratio;
                  const targetArea = 40 * 40;
                  const aspectValue = w / h;
                  const iconWidth = Math.round(Math.sqrt(targetArea * aspectValue));
                  const iconHeight = Math.round(Math.sqrt(targetArea / aspectValue));
                  return (
                    <button
                      key={ratio}
                      type="button"
                      disabled={!interactive}
                      onClick={() => setAspectRatio(ratio)}
                      className={cn(
                        "group flex flex-shrink-0 cursor-pointer flex-col items-center gap-1 rounded-md border px-2.5 py-2 transition-all md:px-3 md:py-2.5",
                        selected
                          ? "border-indigo-400 bg-indigo-950/30"
                          : "border-neutral-700 bg-elevated hover:border-indigo-500",
                      )}
                    >
                      <div
                        className={cn(
                          "rounded-sm transition-all duration-300",
                          selected ? "bg-indigo-500" : "bg-neutral-600 group-hover:bg-indigo-400",
                        )}
                        style={{ width: `${iconWidth}px`, height: `${iconHeight}px` }}
                      />
                      <span
                        className={cn(
                          "text-xs font-semibold transition-colors",
                          selected ? "text-indigo-300" : "text-neutral-400 group-hover:text-indigo-300",
                        )}
                      >
                        {ratio}
                      </span>
                    </button>
                  );
                })}
              </div>

              {sortedRatios.length > COLLAPSED_RATIO_COUNT ? (
                <button
                  type="button"
                  onClick={() => setRatiosExpanded((value) => !value)}
                  className="group flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-neutral-400 transition-all hover:bg-white/5 hover:text-indigo-300"
                >
                  {ratiosExpanded ? iface.aspectRatio.showLess : iface.aspectRatio.showAll}
                  {ratiosExpanded ? (
                    <ChevronUp className="h-3 w-3 transition-transform group-hover:-translate-y-0.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3 w-3 transition-transform group-hover:translate-y-0.5" aria-hidden="true" />
                  )}
                </button>
              ) : null}

              {ratioMismatch ? (
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
                  <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-500" aria-hidden="true" />
                  <p className="text-xs text-amber-200">{iface.aspectRatio.mismatchWarning}</p>
                </div>
              ) : null}
            </div>
          ) : null}

          {unavailable ? (
            <div className="rounded-2xl border border-neutral-700 bg-elevated p-4" role="status">
              <h2 className={workspaceControlStyles.label}>{copy.unavailable.title}</h2>
              <p className="mt-1 text-sm text-neutral-400">{copy.unavailable.description}</p>
            </div>
          ) : null}
        </div>

        {showCta ? (
          <div className="mt-8 space-y-4 bg-panel pb-4 pr-4 pt-6 lg:sticky lg:bottom-0 lg:mt-6 lg:border-t lg:border-neutral-800/50">
            {cost !== null ? (
              <div className="flex items-center gap-2 text-sm text-neutral-300">
                <Zap className="h-4 w-4 fill-platform-cta/10 text-platform-cta" aria-hidden="true" />
                <span>
                  {iface.creditInfo.cost}:{" "}
                  <span className="font-semibold">
                    {cost} {iface.creditInfo.credits}
                  </span>
                </span>
              </div>
            ) : null}
            {errorKey ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                <AlertDescription>{copy.errors[errorKey]}</AlertDescription>
              </Alert>
            ) : null}
            <Button
              type="button"
              size="lg"
              disabled={isGenerateDisabled}
              onClick={phase === "failed" ? handleRetry : handleGenerate}
              className={cn(
                "w-full gap-1 rounded-2xl text-base font-semibold transition-all",
                isGenerateDisabled
                  ? "cursor-not-allowed bg-neutral-700 text-neutral-400 opacity-60 hover:bg-neutral-700"
                  : "cursor-pointer bg-platform-cta text-platform-cta-foreground hover:bg-platform-cta-hover",
              )}
            >
              {ctaBusy || busyUploading ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-5 w-5" aria-hidden="true" />
              )}
              <span>
                {paymentWait === "confirming"
                  ? controller.dictionary.gates.credits.confirming
                  : ctaBusy || busyUploading
                    ? iface.generate.generating
                    : iface.generate.idle}
              </span>
            </Button>
            <p className="text-center text-xs text-neutral-400">
              {copy.consent.text}{" "}
              <Link href={termsHref} className="underline underline-offset-2 hover:text-neutral-300">
                {copy.consent.link}
              </Link>
            </p>
          </div>
        ) : null}
      </div>

      {slot.preview && !slot.remote ? (
        <WorkspaceImageCropModal
          isOpen={showCropModal}
          onClose={() => setShowCropModal(false)}
          imageSrc={slot.preview}
          aspectRatios={sortedRatios}
          defaultAspectRatio={aspectRatio ?? undefined}
          hideOriginalOption={sortedRatios.length > 0}
          dictionary={cropDictionary}
          onConfirm={(data) => {
            setShowCropModal(false);
            void handleCrop(data);
          }}
        />
      ) : null}
      <WorkspaceImageLightbox
        isOpen={showPreview}
        onClose={() => setShowPreview(false)}
        imageUrl={slot.preview ?? ""}
        alt={iface.upload.previewAlt}
        title={iface.upload.lightboxTitle}
        closeLabel={iface.upload.closeLightbox}
      />
    </section>
  );
}

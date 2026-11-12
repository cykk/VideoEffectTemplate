"use client";

import Link from "next/link";
import { Loader2, LoaderCircle, Play, Trash2, Upload, Zap, ZoomIn } from "lucide-react";
import type { RaindanceWorkspaceInterfaceDictionary } from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { workspaceControlStyles } from "@/components/workspace/workspace-control-styles";
import type { RaindanceGeneratorController } from "./use-raindance-generator";

interface RaindanceToolPanelProps {
  iface: RaindanceWorkspaceInterfaceDictionary;
  termsHref: string;
  controller: RaindanceGeneratorController;
}

export function RaindanceToolPanel({ iface, termsHref, controller }: RaindanceToolPanelProps) {
  const {
    rootRef,
    inputRefs,
    copy,
    slots,
    slotErrors,
    phase,
    errorKey,
    unavailable,
    editable,
    showCta,
    ctaBusy,
    ctaLabel,
    hint,
    labels,
    isGenerateDisabled,
    busyUploading,
    cost,
    paymentWait,
    handleFile,
    clearSlot,
    handleGenerate,
    handleRetry,
    fillTemplate,
  } = controller;

  const uploadLabels = [iface.upload.first, iface.upload.second];

  return (
    <section
      ref={rootRef}
      className="relative isolate flex h-full flex-col overflow-hidden rounded-xl bg-panel shadow-md"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden pb-4 pl-4 pr-0 pt-4">
        <div className="scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-transparent min-h-0 flex-1 space-y-5 overflow-y-auto pr-4">
          <header className="space-y-1">
            <h1 className="text-3xl font-bold text-neutral-50">{iface.title}</h1>
            <p className="text-sm text-neutral-400">{iface.subtitle}</p>
          </header>

          <div className="space-y-3">
            <Label className={workspaceControlStyles.label}>{iface.labels.photos}</Label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {slots.map((slot, index) => {
                const working = slot.status === "processing" || slot.status === "uploading";
                const inputId = `raindance-ws-photo-${index}`;
                return (
                  <div key={index} className="space-y-1.5">
                    <span className="text-sm font-medium text-neutral-400">{uploadLabels[index] ?? labels[index]}</span>
                    {!slot.preview ? (
                      <label
                        htmlFor={inputId}
                        className={cn(
                          workspaceControlStyles.uploadZone,
                          "h-[200px]",
                          editable ? workspaceControlStyles.uploadZoneIdle : workspaceControlStyles.uploadZoneDisabled,
                        )}
                      >
                        <input
                          ref={(element) => {
                            inputRefs.current[index] = element;
                          }}
                          id={inputId}
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          disabled={!editable}
                          aria-label={
                            slot.preview
                              ? fillTemplate(copy.slots.replace, { index: index + 1 })
                              : `${labels[index]}: ${copy.slots.add}`
                          }
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = "";
                            void handleFile(index, file);
                          }}
                        />
                        <div className="rounded-full bg-studio-dark p-4">
                          <Upload className="h-7 w-7 text-neutral-400" aria-hidden="true" />
                        </div>
                        <p className={workspaceControlStyles.label}>{iface.upload.clickUpload}</p>
                      </label>
                    ) : (
                      <div className="h-[200px] flex-shrink-0 overflow-hidden">
                        <div className="group relative h-full w-full overflow-hidden rounded-2xl border border-studio-border bg-neutral-800">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={slot.preview}
                            alt={fillTemplate(copy.slots.preview, { index: index + 1 })}
                            className="size-full object-contain transition-transform duration-300 group-hover:scale-105"
                            onError={() => {
                              if (slot.remote) clearSlot(index);
                            }}
                          />
                          <div className="absolute inset-0 bg-black/0 transition-all duration-300 group-hover:bg-black/40" />
                          {editable && !working ? (
                            <div className="absolute inset-x-0 bottom-4 flex justify-center opacity-0 transition-all duration-500 ease-out group-hover:translate-y-0 group-hover:opacity-100 translate-y-3">
                              <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/60 px-2 py-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.5)] backdrop-blur-xl">
                                <button
                                  type="button"
                                  onClick={() => inputRefs.current[index]?.click()}
                                  className="group/btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-all hover:scale-110 hover:bg-white/10 active:scale-95"
                                  title={copy.slots.replace}
                                >
                                  <ZoomIn className="h-4 w-4 text-neutral-400 transition-colors group-hover/btn:text-platform-cta" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => clearSlot(index)}
                                  className="group/btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-all hover:scale-110 hover:bg-white/10 active:scale-95"
                                  title={fillTemplate(copy.slots.remove, { index: index + 1 })}
                                >
                                  <Trash2 className="h-4 w-4 text-neutral-400 transition-colors group-hover/btn:text-red-400" />
                                </button>
                              </div>
                            </div>
                          ) : null}
                          {working ? (
                            <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50 text-xs font-medium text-white">
                              <LoaderCircle className="size-6 animate-spin" aria-hidden="true" />
                              {slot.status === "processing" ? copy.slots.processing : copy.slots.uploading}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    )}
                    {slotErrors[index] ? (
                      <p role="alert" className="text-xs text-red-400">
                        {copy.errors[slotErrors[index]!]}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          {phase === "failed" ? (
            <div className="rounded-2xl border border-red-500/30 bg-red-950/30 p-4" role="alert">
              <h2 className="text-base font-semibold text-red-200">{copy.failed.title}</h2>
              <p className="mt-1 text-sm text-red-300/90">{copy.failed.description}</p>
            </div>
          ) : null}

          {unavailable ? (
            <div className="rounded-2xl border border-neutral-700 bg-elevated p-4" role="status">
              <h2 className={workspaceControlStyles.label}>{copy.unavailable.title}</h2>
              <p className="mt-1 text-sm text-neutral-400">{copy.unavailable.description}</p>
            </div>
          ) : null}

          {errorKey ? (
            <p role="alert" className="text-center text-sm text-red-400">
              {copy.errors[errorKey]}
            </p>
          ) : null}
        </div>

        {showCta ? (
          <div className="mt-6 space-y-4 border-t border-neutral-800/50 bg-panel pb-4 pr-4 pt-6 lg:sticky lg:bottom-0">
            <p className="text-center text-xs text-neutral-400 lg:text-left">{hint}</p>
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
                    : ctaLabel}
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
    </section>
  );
}

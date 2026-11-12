"use client";

import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { cn } from "@markless/shared/src/lib/utils";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

interface WorkspaceImageLightboxProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
  alt: string;
  title: string;
  closeLabel: string;
}

/** 图片放大预览（规格取自 zeovid `image-lightbox.tsx`）。 */
export function WorkspaceImageLightbox({
  isOpen,
  onClose,
  imageUrl,
  alt,
  title,
  closeLabel,
}: WorkspaceImageLightboxProps) {
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (!isOpen) setIsLoaded(false);
  }, [isOpen]);

  if (!imageUrl) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "h-fit max-h-[92vh] w-fit min-h-[320px] min-w-[320px] max-w-[92vw] gap-0 sm:max-w-[92vw] border-none bg-transparent p-0 shadow-none duration-300",
        )}
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <div
          className="relative flex h-full w-full flex-col overflow-hidden rounded-[24px] border border-white/10 bg-neutral-900/60 shadow-[0_32px_120px_rgba(0,0,0,0.8)] backdrop-blur-md"
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            className="group absolute right-1 top-1 z-[60] cursor-pointer rounded-full border border-white/10 bg-neutral-800/90 p-1.5 text-white/90 shadow-2xl backdrop-blur-sm transition-all hover:bg-neutral-700 hover:text-white"
            onClick={onClose}
          >
            <X className="h-4 w-4 transition-transform group-hover:scale-110" aria-hidden="true" />
            <span className="sr-only">{closeLabel}</span>
          </button>

          {!isLoaded ? (
            <div className="absolute inset-0 z-0 flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-white/20" aria-hidden="true" />
            </div>
          ) : null}

          <div className="relative flex h-full w-full select-none items-center justify-center p-2 sm:p-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt={alt}
              className={cn(
                "h-auto max-h-full w-auto max-w-full rounded-lg object-contain shadow-2xl transition-all duration-500",
                isLoaded ? "scale-100 opacity-100" : "scale-95 opacity-0",
              )}
              onLoad={() => setIsLoaded(true)}
              draggable={false}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X, ZoomIn, ZoomOut } from "lucide-react";
import type { ImageCropModalDictionary } from "@markless/shared/src/i18n/types";
import { cn } from "@markless/shared/src/lib/utils";
import { Button } from "@/components/ui/button";

export interface CroppedImageData {
  croppedImage: string;
  aspectRatio: string;
  width: number;
  height: number;
  fileSizeBytes: number;
}

interface WorkspaceImageCropModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageSrc: string;
  aspectRatios: string[];
  defaultAspectRatio?: string;
  onConfirm: (data: CroppedImageData) => void;
  /** 父级已有比例选择器时隐藏 "Original" 选项 */
  hideOriginalOption?: boolean;
  dictionary: ImageCropModalDictionary;
}

interface RatioOption {
  value: string;
  label: string;
  isOriginal: boolean;
}

const FALLBACK_RATIOS = ["16:9", "9:16", "1:1", "4:3", "3:4"];

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

const getSimplifiedRatio = (width: number, height: number): string => {
  const divisor = gcd(width, height);
  return `${width / divisor}:${height / divisor}`;
};

const getAspectRatioValue = (ratio: string) => {
  const [w, h] = ratio.split(":").map(Number);
  return w / h;
};

const findMatchingStandardRatio = (imageRatio: number, standardRatios: string[]): string | null =>
  standardRatios.find((ratio) => Math.abs(getAspectRatioValue(ratio) - imageRatio) < 0.02) ?? null;

/**
 * 图片裁剪弹窗：规格取自 zeovid `image-crop-modal.tsx`
 * （拖拽平移、滚轮/滑块缩放、比例选择、导出 JPEG）。
 */
export function WorkspaceImageCropModal({
  isOpen,
  onClose,
  imageSrc,
  aspectRatios,
  defaultAspectRatio,
  onConfirm,
  hideOriginalOption = false,
  dictionary,
}: WorkspaceImageCropModalProps) {
  const [selectedAspectRatio, setSelectedAspectRatio] = useState(
    defaultAspectRatio || aspectRatios[0] || "16:9",
  );
  const [baseScale, setBaseScale] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [cropAreaSize, setCropAreaSize] = useState({ width: 0, height: 0 });
  const [displayRatios, setDisplayRatios] = useState<RatioOption[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [userHasInteracted, setUserHasInteracted] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isInitializedRef = useRef(false);

  const scale = baseScale * zoom;

  useEffect(() => {
    if (isOpen) {
      const scrollY = window.scrollY;
      document.body.style.overflow = "hidden";
      document.body.style.position = "fixed";
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = "100%";
      return () => {
        document.body.style.overflow = "";
        document.body.style.position = "";
        document.body.style.top = "";
        document.body.style.width = "";
        window.scrollTo(0, scrollY);
      };
    }
    isInitializedRef.current = false;
    setIsReady(false);
    setUserHasInteracted(false);
  }, [isOpen]);

  const buildDisplayRatios = useCallback(
    (imgWidth: number, imgHeight: number, ratios: string[], hideOriginal: boolean): RatioOption[] => {
      if (imgWidth === 0 || imgHeight === 0) return [];
      const imageRatio = imgWidth / imgHeight;
      const standardRatios = ratios.length > 0 ? ratios : FALLBACK_RATIOS;

      if (hideOriginal) {
        return standardRatios.map((ratio) => ({ value: ratio, label: ratio, isOriginal: false }));
      }

      const matchedRatio = findMatchingStandardRatio(imageRatio, standardRatios);
      if (matchedRatio) {
        return standardRatios.map((ratio) => ({
          value: ratio,
          label: ratio === matchedRatio ? `${ratio} ${dictionary.originalSuffix}` : ratio,
          isOriginal: ratio === matchedRatio,
        }));
      }
      return [
        { value: getSimplifiedRatio(imgWidth, imgHeight), label: dictionary.original, isOriginal: true },
        ...standardRatios.map((ratio) => ({ value: ratio, label: ratio, isOriginal: false })),
      ];
    },
    [dictionary.original, dictionary.originalSuffix],
  );

  const calculateCropAreaSize = useCallback(
    (aspectRatioOverride?: string) => {
      const container = containerRef.current;
      if (!container) return { width: 0, height: 0 };
      const containerWidth = container.clientWidth;
      const containerHeight = container.clientHeight;
      const aspectRatio = getAspectRatioValue(aspectRatioOverride || selectedAspectRatio);
      let cropWidth = containerWidth;
      let cropHeight = containerWidth / aspectRatio;
      if (cropHeight > containerHeight) {
        cropHeight = containerHeight;
        cropWidth = cropHeight * aspectRatio;
      }
      return { width: cropWidth, height: cropHeight };
    },
    [selectedAspectRatio],
  );

  const calculateBaseScale = useCallback(
    (imgWidth: number, imgHeight: number, cropWidth: number, cropHeight: number) => {
      if (cropWidth === 0 || cropHeight === 0) return 1;
      const imageAspect = imgWidth / imgHeight;
      const cropAspect = cropWidth / cropHeight;
      const fillScale = imageAspect > cropAspect ? cropHeight / imgHeight : cropWidth / imgWidth;
      return Math.min(5, fillScale);
    },
    [],
  );

  const handleReset = useCallback(() => {
    setSelectedAspectRatio(defaultAspectRatio || aspectRatios[0] || "16:9");
    setZoom(1);
    setPosition({ x: 0, y: 0 });
    if (imageSize.width > 0 && imageSize.height > 0 && cropAreaSize.width > 0 && cropAreaSize.height > 0) {
      setBaseScale(calculateBaseScale(imageSize.width, imageSize.height, cropAreaSize.width, cropAreaSize.height));
    }
  }, [imageSize, cropAreaSize, calculateBaseScale, defaultAspectRatio, aspectRatios]);

  useEffect(() => {
    if (imageSize.width === 0 || imageSize.height === 0) return;
    const ratios = buildDisplayRatios(imageSize.width, imageSize.height, aspectRatios, hideOriginalOption);
    setDisplayRatios(ratios);
    if (!isInitializedRef.current && !userHasInteracted) {
      const originalOption = ratios.find((item) => item.isOriginal);
      if (originalOption) setSelectedAspectRatio(originalOption.value);
    }
  }, [aspectRatios, imageSize, hideOriginalOption, buildDisplayRatios, userHasInteracted]);

  useEffect(() => {
    if (!imageSrc) return;
    const img = new Image();
    img.onload = () => {
      setImageSize((prev) =>
        prev.width === img.width && prev.height === img.height ? prev : { width: img.width, height: img.height },
      );
      setPosition({ x: 0, y: 0 });
      const ratios = buildDisplayRatios(img.width, img.height, aspectRatios, hideOriginalOption);
      setDisplayRatios(ratios);
      const originalOption = ratios.find((item) => item.isOriginal);
      if (!isInitializedRef.current) {
        if (originalOption) setSelectedAspectRatio(originalOption.value);
        isInitializedRef.current = true;
      }
    };
    img.src = imageSrc;
  }, [imageSrc, aspectRatios, hideOriginalOption, buildDisplayRatios]);

  useEffect(() => {
    if (!isOpen || !containerRef.current || imageSize.width === 0 || imageSize.height === 0) return;
    let cancelled = false;
    const attemptInitialization = (targetRatio: string, attempts = 0) => {
      if (cancelled) return;
      const size = calculateCropAreaSize(targetRatio);
      if (size.width > 0 && size.height > 0) {
        setCropAreaSize(size);
        setBaseScale(calculateBaseScale(imageSize.width, imageSize.height, size.width, size.height));
        setZoom(1);
        setIsReady(true);
      } else if (attempts < 30) {
        window.setTimeout(() => attemptInitialization(targetRatio, attempts + 1), 50);
      }
    };
    const targetRatio = selectedAspectRatio || defaultAspectRatio || aspectRatios[0] || "16:9";
    const frame = requestAnimationFrame(() => attemptInitialization(targetRatio));
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [isOpen, imageSize, selectedAspectRatio, calculateCropAreaSize, calculateBaseScale, defaultAspectRatio, aspectRatios]);

  useEffect(() => {
    if (!containerRef.current || imageSize.width === 0 || imageSize.height === 0) return;
    const apply = (size: { width: number; height: number }) => {
      setCropAreaSize(size);
      setBaseScale(calculateBaseScale(imageSize.width, imageSize.height, size.width, size.height));
      setPosition({ x: 0, y: 0 });
      setIsReady(true);
    };
    const size = calculateCropAreaSize();
    if (size.width > 0 && size.height > 0) {
      apply(size);
      return;
    }
    const frame = requestAnimationFrame(() => {
      const retry = calculateCropAreaSize();
      if (retry.width > 0 && retry.height > 0) apply(retry);
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedAspectRatio, calculateCropAreaSize, calculateBaseScale, imageSize]);

  useEffect(() => {
    const handleResize = () => {
      const size = calculateCropAreaSize();
      if (size.width > 0 && size.height > 0) setCropAreaSize(size);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [calculateCropAreaSize]);

  const handleMouseDown = (event: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: event.clientX - position.x, y: event.clientY - position.y });
  };

  const handleMouseMove = useCallback(
    (event: MouseEvent) => {
      if (!isDragging) return;
      setPosition({ x: event.clientX - dragStart.x, y: event.clientY - dragStart.y });
    },
    [isDragging, dragStart],
  );

  const handleMouseUp = useCallback(() => setIsDragging(false), []);

  useEffect(() => {
    if (!isDragging) return;
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  const handleWheel = useCallback((event: WheelEvent) => {
    event.preventDefault();
    const delta = event.deltaY > 0 ? -0.05 : 0.05;
    setZoom((prev) => Math.max(1, Math.min(3, prev + delta)));
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => container.removeEventListener("wheel", handleWheel);
  }, [handleWheel, isOpen]);

  const generateCroppedImage = useCallback(() => {
    if (!canvasRef.current || !containerRef.current || !imageRef.current) return null;
    if (cropAreaSize.width === 0 || cropAreaSize.height === 0) return null;
    const canvas = canvasRef.current;
    const containerRect = containerRef.current.getBoundingClientRect();
    const imgRect = imageRef.current.getBoundingClientRect();
    const containerOffsetX = (containerRect.width - cropAreaSize.width) / 2;
    const containerOffsetY = (containerRect.height - cropAreaSize.height) / 2;
    const imgOffsetX = imgRect.left - containerRect.left - containerOffsetX;
    const imgOffsetY = imgRect.top - containerRect.top - containerOffsetY;
    const sourceX = -imgOffsetX / scale;
    const sourceY = -imgOffsetY / scale;
    const sourceWidth = cropAreaSize.width / scale;
    const sourceHeight = cropAreaSize.height / scale;
    canvas.width = Math.round(sourceWidth);
    canvas.height = Math.round(sourceHeight);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(imageRef.current, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height);
    try {
      return canvas.toDataURL("image/jpeg", 0.95);
    } catch {
      return null;
    }
  }, [cropAreaSize, scale]);

  const handleConfirm = () => {
    const croppedImage = generateCroppedImage();
    const canvas = canvasRef.current;
    if (!croppedImage || !canvas) return;
    const base64Data = croppedImage.split(",")[1] ?? "";
    const padding = (base64Data.match(/=/g) || []).length;
    onConfirm({
      croppedImage,
      aspectRatio: selectedAspectRatio,
      width: canvas.width,
      height: canvas.height,
      fileSizeBytes: Math.floor((base64Data.length * 3) / 4) - padding,
    });
  };

  if (!isOpen) return null;

  const maskId = `cropMask-${selectedAspectRatio}-${cropAreaSize.width}-${cropAreaSize.height}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm md:p-6">
      <div className="relative flex max-h-[calc(100vh-48px)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-neutral-900 shadow-2xl">
        <div className="flex flex-shrink-0 items-center justify-between border-b border-neutral-800 px-4 py-3 md:px-6 md:py-4">
          <h2 className="text-lg font-semibold text-neutral-50 md:text-xl">{dictionary.title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer touch-manipulation rounded-lg p-1.5 transition-colors hover:bg-neutral-800 md:p-1"
            aria-label={dictionary.close}
          >
            <X className="h-5 w-5 text-neutral-400 md:h-6 md:w-6" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
          <div
            ref={containerRef}
            className="relative h-[400px] w-full overflow-hidden rounded-xl bg-neutral-800 md:h-[500px] lg:h-[550px]"
            style={{ cursor: isDragging ? "grabbing" : "grab" }}
            onMouseDown={handleMouseDown}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imageRef}
              src={imageSrc}
              alt={dictionary.previewAlt}
              crossOrigin="anonymous"
              className={cn(
                "absolute left-1/2 top-1/2 max-w-none select-none transition-opacity duration-200",
                isReady ? "opacity-100" : "opacity-0",
              )}
              style={{
                transform: `translate(calc(-50% + ${position.x}px), calc(-50% + ${position.y}px)) scale(${scale})`,
                transformOrigin: "center",
              }}
              draggable={false}
            />

            {!isReady ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="flex flex-col items-center gap-3">
                  <div className="h-12 w-12 animate-spin rounded-full border-4 border-neutral-700 border-t-indigo-500" />
                  <p className="text-sm text-neutral-400">{dictionary.preparing}</p>
                </div>
              </div>
            ) : null}

            {cropAreaSize.width > 0 && cropAreaSize.height > 0 && containerRef.current ? (
              <div key={`crop-overlay-${selectedAspectRatio}-${cropAreaSize.width}-${cropAreaSize.height}`}>
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div
                    className="relative transition-all duration-300"
                    style={{ width: `${cropAreaSize.width}px`, height: `${cropAreaSize.height}px` }}
                  >
                    <div className="absolute inset-0 rounded-sm border-2 border-white/80 shadow-lg" />
                  </div>
                </div>
                <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
                  <defs>
                    <mask id={maskId}>
                      <rect width="100%" height="100%" fill="white" />
                      <rect
                        x={(containerRef.current.clientWidth - cropAreaSize.width) / 2}
                        y={(containerRef.current.clientHeight - cropAreaSize.height) / 2}
                        width={cropAreaSize.width}
                        height={cropAreaSize.height}
                        fill="black"
                      />
                    </mask>
                  </defs>
                  <rect width="100%" height="100%" fill="rgba(0,0,0,0.6)" mask={`url(#${maskId})`} />
                </svg>
              </div>
            ) : null}
          </div>

          <div className="mt-4 flex items-center gap-2 md:mt-6 md:gap-4">
            <button
              type="button"
              onClick={() => setZoom((value) => Math.max(1, value - 0.05))}
              className="cursor-pointer touch-manipulation rounded-lg p-2 transition-colors hover:bg-neutral-800"
              aria-label={dictionary.zoomOut}
            >
              <ZoomOut className="h-5 w-5 text-neutral-400" aria-hidden="true" />
            </button>
            <input
              type="range"
              min="1"
              max="3"
              step="0.05"
              value={zoom}
              onChange={(event) => setZoom(parseFloat(event.target.value))}
              className="h-2 flex-1 cursor-pointer touch-manipulation rounded-lg accent-indigo-500"
              aria-label={dictionary.zoomLevel}
            />
            <button
              type="button"
              onClick={() => setZoom((value) => Math.min(3, value + 0.05))}
              className="cursor-pointer touch-manipulation rounded-lg p-2 transition-colors hover:bg-neutral-800"
              aria-label={dictionary.zoomIn}
            >
              <ZoomIn className="h-5 w-5 text-neutral-400" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 md:mt-6">
            <h3 className="mb-3 text-sm font-semibold text-neutral-50 md:text-base">{dictionary.aspectRatio}</h3>
            <div className="scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-transparent flex gap-2 overflow-x-auto pb-2 md:gap-3">
              {displayRatios.length === 0 ? (
                <p className="text-sm text-neutral-400">{dictionary.loadingRatios}</p>
              ) : (
                displayRatios.map((option) => {
                  const [w, h] = option.value.split(":").map(Number);
                  const isSelected = selectedAspectRatio === option.value;
                  const targetArea = 40 * 40;
                  const aspectValue = w / h;
                  const iconWidth = Math.round(Math.sqrt(targetArea * aspectValue));
                  const iconHeight = Math.round(Math.sqrt(targetArea / aspectValue));
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        setSelectedAspectRatio(option.value);
                        setUserHasInteracted(true);
                      }}
                      className="group flex flex-shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-neutral-700 bg-neutral-800/50 px-4 py-3 transition-all"
                      aria-label={dictionary.ratioAria.replace("{ratio}", option.label)}
                    >
                      <div
                        className={cn(
                          "rounded-sm transition-all duration-300",
                          isSelected ? "bg-indigo-500" : "bg-neutral-600 group-hover:bg-indigo-400",
                        )}
                        style={{ width: `${iconWidth}px`, height: `${iconHeight}px` }}
                      />
                      <span
                        className={cn(
                          "whitespace-nowrap text-xs font-semibold transition-colors",
                          isSelected ? "text-indigo-300" : "text-neutral-400 group-hover:text-indigo-300",
                        )}
                      >
                        {option.label}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-stretch justify-between gap-3 border-t border-neutral-800 px-4 py-4 sm:flex-row sm:items-center md:px-6">
          <Button
            type="button"
            onClick={handleReset}
            variant="ghost"
            className="cursor-pointer text-neutral-400 hover:bg-neutral-800 hover:text-neutral-50"
          >
            {dictionary.reset}
          </Button>
          <div className="flex gap-3">
            <Button
              type="button"
              onClick={onClose}
              variant="outline"
              className="cursor-pointer border-neutral-700 text-neutral-300 hover:bg-neutral-800"
            >
              {dictionary.cancel}
            </Button>
            <Button type="button" onClick={handleConfirm} className="cursor-pointer">
              {dictionary.confirm}
            </Button>
          </div>
        </div>
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}

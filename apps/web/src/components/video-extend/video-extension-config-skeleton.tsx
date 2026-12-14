import { cn } from "@markless/shared/src/lib/utils";

function SkeletonBar({ className }: { className?: string }) {
  return <div className={cn("rounded-xl bg-neutral-800/80 motion-safe:animate-pulse", className)} aria-hidden="true" />;
}

interface VideoExtensionConfigSkeletonProps {
  loadingLabel: string;
  variant: "model" | "durationResolution" | "footer";
}

export function VideoExtensionConfigSkeleton({ loadingLabel, variant }: VideoExtensionConfigSkeletonProps) {
  if (variant === "model") {
    return (
      <div className="space-y-3" aria-busy="true" aria-label={loadingLabel}>
        <SkeletonBar className="h-4 w-24" />
        <SkeletonBar className="h-12 w-full rounded-2xl" />
      </div>
    );
  }

  if (variant === "durationResolution") {
    return (
      <div className="space-y-5" aria-busy="true" aria-label={loadingLabel}>
        <div className="space-y-3">
          <SkeletonBar className="h-4 w-32" />
          <div className="flex items-center gap-1.5">
            <div className="min-w-0 flex-1 space-y-2">
              <SkeletonBar className="h-1 w-full rounded-full" />
              <div className="flex justify-between">
                <SkeletonBar className="h-3 w-6" />
                <SkeletonBar className="h-3 w-8" />
              </div>
            </div>
            <SkeletonBar className="h-4 w-8 shrink-0" />
          </div>
        </div>
        <div className="flex gap-3">
          <SkeletonBar className="h-12 flex-1 rounded-lg" />
          <SkeletonBar className="h-12 flex-1 rounded-lg" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3" aria-busy="true" aria-label={loadingLabel}>
      <SkeletonBar className="h-4 w-40" />
      <SkeletonBar className="h-12 w-full rounded-2xl" />
    </div>
  );
}
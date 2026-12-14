const modelLogoPaths: Record<string, string> = {
  "google/gemini-omni-1.2-flash": "/model-logo/google.png",
};

export function getVideoExtensionModelLogo(modelSlug: string): string | null {
  return modelLogoPaths[modelSlug] ?? null;
}

export function getVideoExtensionModelFallback(modelName: string): string {
  return modelName.trim().charAt(0).toUpperCase() || "?";
}

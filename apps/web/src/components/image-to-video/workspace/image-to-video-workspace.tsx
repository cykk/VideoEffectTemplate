"use client";

import type {
  AuthModalDictionary,
  ImageCropModalDictionary,
  ImageToVideoHomeDictionary,
  ImageToVideoWorkspaceInterfaceDictionary,
} from "@markless/shared/src/i18n/types";
import type { CreditPackInfo } from "@/components/home/raindance/lib/format";
import { AuthSheet } from "@/components/home/raindance/auth-sheet";
import { CreditsSheet } from "@/components/home/raindance/credits-sheet";
import { ImageToVideoToolPanel } from "./image-to-video-tool-panel";
import { useImageToVideoGenerator } from "./use-image-to-video-generator";

interface ImageToVideoWorkspaceProps {
  marketingDictionary: ImageToVideoHomeDictionary;
  interfaceDictionary: ImageToVideoWorkspaceInterfaceDictionary;
  authDictionary: AuthModalDictionary;
  cropDictionary: ImageCropModalDictionary;
  packs: CreditPackInfo[];
  termsHref: string;
}

export function ImageToVideoWorkspace({
  marketingDictionary,
  interfaceDictionary,
  authDictionary,
  cropDictionary,
  packs,
  termsHref,
}: ImageToVideoWorkspaceProps) {
  const controller = useImageToVideoGenerator({
    dictionary: marketingDictionary,
    resumeBase: "/image-to-video",
  });

  const { gate, setGate, dictionary, cost, credits, resumePath, paymentWait } = controller;

  return (
    <div className="flex h-full min-h-[600px] flex-col overflow-hidden lg:min-h-0">
      <div className="min-h-0 flex-1 overflow-hidden">
        <ImageToVideoToolPanel iface={interfaceDictionary} cropDictionary={cropDictionary} termsHref={termsHref} controller={controller} />
      </div>

      {paymentWait === "pending" ? (
        <p role="status" className="px-4 pb-3 text-center text-sm text-muted-foreground">
          {dictionary.gates.credits.pending}
        </p>
      ) : null}

      <AuthSheet
        open={gate === "auth"}
        onOpenChange={(open) => setGate(open ? "auth" : null)}
        dictionary={dictionary.gates}
        authDictionary={authDictionary}
        resumePath={resumePath}
      />
      <CreditsSheet
        open={gate === "credits"}
        onOpenChange={(open) => setGate(open ? "credits" : null)}
        dictionary={dictionary.gates.credits}
        packs={packs}
        cost={cost}
        balance={credits}
        resumePath={resumePath}
      />
    </div>
  );
}

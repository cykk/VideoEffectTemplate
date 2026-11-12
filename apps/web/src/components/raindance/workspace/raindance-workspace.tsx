"use client";

import type {
  AuthModalDictionary,
  RaindanceHomeDictionary,
  RaindanceWorkspaceInterfaceDictionary,
  WorkspaceCreationsDictionary,
} from "@markless/shared/src/i18n/types";
import type { CreditPackInfo } from "@/components/home/raindance/lib/format";
import { AuthSheet } from "@/components/home/raindance/auth-sheet";
import { CreditsSheet } from "@/components/home/raindance/credits-sheet";
import { RaindanceToolPanel } from "./raindance-tool-panel";
import { RaindanceTasksPanel } from "./raindance-tasks-panel";
import { useRaindanceGenerator } from "./use-raindance-generator";

interface RaindanceWorkspaceProps {
  marketingDictionary: RaindanceHomeDictionary;
  interfaceDictionary: RaindanceWorkspaceInterfaceDictionary;
  creationsDictionary: WorkspaceCreationsDictionary;
  authDictionary: AuthModalDictionary;
  packs: CreditPackInfo[];
  termsHref: string;
}

export function RaindanceWorkspace({
  marketingDictionary,
  interfaceDictionary,
  creationsDictionary,
  authDictionary,
  packs,
  termsHref,
}: RaindanceWorkspaceProps) {
  const controller = useRaindanceGenerator({
    dictionary: marketingDictionary,
    resumeBase: "/raindance",
  });

  const { gate, setGate, dictionary, cost, credits, resumePath, paymentWait } = controller;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="grid min-h-0 flex-1 gap-4 p-4 lg:grid-cols-[2fr_3fr]">
        <div className="flex h-full min-h-[420px] flex-col overflow-hidden lg:min-h-0">
          <RaindanceToolPanel iface={interfaceDictionary} termsHref={termsHref} controller={controller} />
        </div>
        <aside className="flex h-full min-h-[320px] flex-col overflow-hidden rounded-xl bg-panel pb-4 pl-4 pr-0 pt-4 shadow-md lg:min-h-0">
          <RaindanceTasksPanel
            iface={interfaceDictionary}
            creationsDictionary={creationsDictionary}
            generatorCopy={marketingDictionary.generator}
            controller={controller}
          />
        </aside>
      </div>

      {paymentWait === "pending" ? (
        <p role="status" className="px-4 pb-4 text-center text-sm text-muted-foreground">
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

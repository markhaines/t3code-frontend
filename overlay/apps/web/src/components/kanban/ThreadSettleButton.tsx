import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { useRouter } from "@tanstack/react-router";
import { T, useGT } from "gt-react";
import { CircleCheckIcon } from "lucide-react";

import { useThreadActions } from "../../hooks/useThreadActions";
import { settleAndAdvance } from "../../settleAndAdvance";
import { useThreadShell } from "../../state/entities";
import { threadTriagePermitted } from "../../state/use-orchestration-command";
import { Button } from "../ui/button";
import { toastManager } from "../ui/toast";
import { openedFromBoard } from "./boardReturn";

/** Settles the open thread. A settled thread shows T3's own Un-settle line instead. */
export function ThreadSettleButton({ threadRef }: { readonly threadRef: ScopedThreadRef }) {
  const gt = useGT();
  const router = useRouter();
  const thread = useThreadShell(threadRef);
  const { settleThread } = useThreadActions();
  if (
    !thread ||
    thread.settledOverride === "settled" ||
    !threadTriagePermitted(threadRef.environmentId)
  ) {
    return null;
  }

  const settle = async () => {
    // The sidebar settles, then moves on to the board or the next thread.
    if (settleAndAdvance(threadRef)) return;
    const pathname = router.state.location.pathname;
    const result = await settleThread(threadRef);
    if (result._tag === "Failure") {
      if (isAtomCommandInterrupted(result)) return;
      const error = squashAtomCommandFailure(result);
      toastManager.add({
        type: "error",
        title: gt`Failed to settle thread`,
        description: error instanceof Error ? error.message : gt`An error occurred.`,
      });
      return;
    }
    if (router.state.location.pathname === pathname && openedFromBoard(pathname)) {
      void router.navigate({ to: "/kanban" });
    }
  };

  return (
    <Button size="xs" className="shrink-0" onClick={() => void settle()}>
      <CircleCheckIcon className="size-3.5" aria-hidden />
      <T>Settle</T>
    </Button>
  );
}

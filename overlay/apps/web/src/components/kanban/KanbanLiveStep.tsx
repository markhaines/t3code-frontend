import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { useMessages } from "gt-react";

import { deriveTimelineEntriesFromVisibleTurnItems } from "../../session-logic";
import { useThreadVisibleTurnItems } from "../../state/entities";
import { turnDetail } from "../chat/turnDetailAnnouncement";
import { tk, useKanbanLang } from "./kanbanI18n";
import { cleanSnippetLine } from "./kanbanTypes";

/**
 * What a running thread is doing right now: its current step, or what it is writing.
 * Mount it for running threads only: it keeps the thread's feed open while it is on screen.
 */
export function KanbanLiveStep(props: {
  readonly thread: EnvironmentThreadShell;
  readonly workspaceRoot: string | null;
}) {
  const { thread } = props;
  const lang = useKanbanLang();
  const m = useMessages();
  const rows = useThreadVisibleTurnItems(scopeThreadRef(thread.environmentId, thread.id));
  // Only the latest turn matters, and a long thread would be costly to go through on every update.
  const turnStart = rows.findLastIndex((row) => row.item.type === "user_message");
  const { activity, messages } = turnDetail(
    deriveTimelineEntriesFromVisibleTurnItems({
      visibleTurnItems: rows.slice(Math.max(turnStart, 0)),
      optimisticMessages: [],
    }),
    thread.worktreePath ?? props.workspaceRoot ?? undefined,
    null,
    false,
    m,
  );
  return (
    <span className="truncate text-muted-foreground/80">
      {activity || cleanSnippetLine(messages.at(-1)?.text ?? "") || tk(lang, "处理中", "Working")}
    </span>
  );
}

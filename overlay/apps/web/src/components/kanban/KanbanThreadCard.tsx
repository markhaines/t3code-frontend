/* oxlint-disable t3code/no-untranslated-copy, shadcn/no-arbitrary-values -- personal Chinese kanban fork */
import { type DragEvent, useEffect, useState } from "react";
import {
  CheckIcon,
  GitBranchIcon,
  PencilIcon,
  PinIcon,
  RotateCcwIcon,
  TagIcon,
  XIcon,
} from "lucide-react";

import { cn } from "~/lib/utils";
import { PullRequestGlyph } from "../pullRequest/pullRequestIcons";
import {
  groupIconColor,
  projectIconColorClassName,
  projectIconTintClassName,
} from "../../projectIconColors";
import { Spinner } from "../ui/spinner";
import { ThreadTagChip, toggleSidebarTagFilter, usePickedTagColors } from "../sidebar/ThreadTags";
import { KanbanLiveStep } from "./KanbanLiveStep";
import { KanbanTopicTile } from "./KanbanTopicTile";
import { tk, useKanbanLang } from "./kanbanI18n";
import type { KanbanCollection } from "./kanbanStorage";
import { type EnrichedThread, extractCardSnippet, formatAge } from "./kanbanTypes";

function formatElapsedCompact(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) return `${hrs}h${String(mins).padStart(2, "0")}m`;
  if (mins > 0) return `${mins}m${String(secs).padStart(2, "0")}s`;
  return `${secs}s`;
}

function LiveElapsed({ startedAtIso }: { readonly startedAtIso: string }) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- ticks live elapsed run duration once per second while card is actively running
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const startMs = Date.parse(startedAtIso);
  if (!Number.isFinite(startMs)) return null;
  const elapsedSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));

  return (
    <span className="inline-flex items-center gap-1 text-info tabular-nums">
      <Spinner size="xs" />
      {formatElapsedCompact(elapsedSec)}
    </span>
  );
}

export interface KanbanThreadCardProps {
  readonly item: EnrichedThread;
  readonly isEditing: boolean;
  readonly collections: readonly KanbanCollection[];
  readonly tagMenuOpen: boolean;
  readonly onDragStart: (e: DragEvent, item: EnrichedThread) => void;
  readonly onOpen: (item: EnrichedThread) => void;
  readonly onSettle: (item: EnrichedThread) => void;
  readonly onUnsettle: (item: EnrichedThread) => void;
  readonly onStartRename: (key: string) => void;
  readonly onCommitRename: (item: EnrichedThread, title: string) => void;
  readonly onCancelRename: () => void;
  readonly onTogglePin: (item: EnrichedThread) => void;
  readonly onToggleTagMenu: (key: string) => void;
  readonly onCloseTagMenu: () => void;
  readonly onToggleCollection: (colId: string, threadKey: string) => void;
}

export function KanbanThreadCard({
  item,
  isEditing,
  collections,
  tagMenuOpen,
  onDragStart,
  onOpen,
  onSettle,
  onUnsettle,
  onStartRename,
  onCommitRename,
  onCancelRename,
  onTogglePin,
  onToggleTagMenu,
  onCloseTagMenu,
  onToggleCollection,
}: KanbanThreadCardProps) {
  const lang = useKanbanLang();
  const pickedColor = usePickedTagColors();
  // Only a color someone picked tints the card, so the board stays plain until you say otherwise.
  const highlight = item.thread.tags?.map(pickedColor).find((color) => color);
  const linkedCols = collections.filter((c) => c.threadKeys.includes(item.key));
  const modelName = item.thread.modelSelection?.model ?? "";
  const runStartedAt =
    item.thread.runtime?.activityStartedAt ??
    item.thread.latestRun?.startedAt ??
    item.thread.updatedAt;
  const hasGreenDoneCheck =
    item.column === "confirm" &&
    !item.isWorking &&
    !item.isError &&
    !item.needsInput &&
    (item.isUnseenDone || item.isNeverVisitedDone);
  // Amber means one thing on the board: this thread is waiting for you.
  const isWaiting = item.needsInput && !item.isError && !item.isWorking;
  // The status already says what a waiting thread needs.
  const snippet = isWaiting || item.isWorking ? null : extractCardSnippet(item);
  const topicColor = groupIconColor(item.group?.icon);
  const nonDefaultBranch =
    item.thread.branch && item.thread.branch !== "main" && item.thread.branch !== "master"
      ? item.thread.branch
      : null;

  return (
    <div
      draggable={!isEditing}
      onDragStart={(e) => {
        if (isEditing) {
          e.preventDefault();
          return;
        }
        onDragStart(e, item);
      }}
      onClick={() => {
        if (!isEditing) onOpen(item);
      }}
      className={cn(
        "group relative cursor-pointer rounded-xl border bg-card px-3 py-2.5 transition-all duration-150",
        isWaiting
          ? "border-warning/70 shadow-[0_0_12px_1px_--alpha(var(--color-warning)/35%)] hover:border-warning"
          : "border-border/55 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:border-border/90 hover:shadow-sm",
        highlight &&
          cn(
            "isolate before:absolute before:inset-0 before:-z-10 before:rounded-xl",
            projectIconTintClassName(highlight),
          ),
      )}
    >
      <div
        className="absolute top-2 right-2 z-10 hidden items-center gap-0.5 rounded-lg border border-border/70 bg-popover/95 p-0.5 shadow-md ring-1 ring-border/30 backdrop-blur-xs group-hover:flex"
        onClick={(e) => e.stopPropagation()}
      >
        {item.column !== "archived" ? (
          <button
            type="button"
            aria-label={tk(lang, "验收归档", "Settle")}
            onClick={() => onSettle(item)}
            className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-2xs font-medium text-success hover:bg-muted"
          >
            <CheckIcon className="size-3" />
            {tk(lang, "归档", "Settle")}
          </button>
        ) : (
          <button
            type="button"
            aria-label={tk(lang, "恢复到待验收", "Unsettle")}
            onClick={() => onUnsettle(item)}
            className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-2xs font-medium text-foreground hover:bg-muted"
          >
            <RotateCcwIcon className="size-3" />
            {tk(lang, "恢复", "Unsettle")}
          </button>
        )}
        <button
          type="button"
          aria-label="Rename thread"
          onClick={() => onStartRename(item.key)}
          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <PencilIcon className="size-3" />
        </button>
        <button
          type="button"
          aria-label={item.thread.pinnedAt ? "Unpin" : "Pin"}
          onClick={() => onTogglePin(item)}
          className={cn(
            "rounded-md p-1 hover:bg-muted",
            item.thread.pinnedAt ? "text-primary" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <PinIcon className="size-3" />
        </button>
        {collections.length > 0 ? (
          <button
            type="button"
            aria-label="Add to topic"
            onClick={() => onToggleTagMenu(item.key)}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <TagIcon className="size-3" />
          </button>
        ) : null}
      </div>

      {tagMenuOpen ? (
        <div
          className="mb-2 flex flex-wrap gap-1 rounded-lg border border-border/70 bg-muted/50 p-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {collections.map((c) => {
            const linked = c.threadKeys.includes(item.key);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onToggleCollection(c.id, item.key)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-2xs transition-colors",
                  linked
                    ? "bg-primary/15 font-medium text-foreground"
                    : "bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="size-1.5 rounded-full" style={{ backgroundColor: c.color }} />
                {c.name}
              </button>
            );
          })}
          <button
            type="button"
            aria-label="Close topic picker"
            onClick={onCloseTagMenu}
            className="ml-auto text-2xs text-muted-foreground hover:text-foreground"
          >
            <XIcon className="size-3" />
          </button>
        </div>
      ) : null}

      <div className="flex gap-2.5">
        <KanbanTopicTile group={item.group} />
        <div className="min-w-0 flex-1">
          {isEditing ? (
            <input
              autoFocus
              dir="auto"
              aria-label="Edit thread name"
              defaultValue={item.thread.title}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onFocus={(e) => e.currentTarget.select()}
              onBlur={(e) => onCommitRename(item, e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  onCommitRename(item, e.currentTarget.value);
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  onCancelRename();
                }
              }}
              className="w-full rounded-md border border-primary/60 bg-background px-2 py-1 text-[13px] leading-snug font-medium text-foreground outline-none ring-1 ring-inset ring-primary/30"
            />
          ) : (
            <div className="line-clamp-2 text-[13px] leading-snug font-medium text-card-foreground">
              {item.thread.title || "(untitled)"}
            </div>
          )}

          {item.isWorking || snippet || nonDefaultBranch ? (
            <div className="mt-1 flex items-center gap-2 truncate text-2xs">
              {item.isWorking ? (
                <KanbanLiveStep thread={item.thread} workspaceRoot={item.workspaceRoot} />
              ) : snippet ? (
                <span
                  className={cn(
                    "truncate",
                    snippet.tone === "error"
                      ? "text-destructive/90"
                      : snippet.tone === "warning"
                        ? "text-warning"
                        : snippet.tone === "primary"
                          ? "text-primary/90"
                          : "text-muted-foreground/80",
                  )}
                >
                  {snippet.text}
                </span>
              ) : null}
              {nonDefaultBranch ? (
                <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-2xs opacity-75">
                  <GitBranchIcon className="size-2.5" />
                  {nonDefaultBranch}
                </span>
              ) : null}
            </div>
          ) : null}

          {linkedCols.length > 0 ? (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {linkedCols.map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1 rounded-md bg-muted/70 px-1.5 py-0.5 text-2xs text-muted-foreground"
                >
                  <span className="size-1.5 rounded-full" style={{ backgroundColor: c.color }} />
                  {c.name}
                </span>
              ))}
            </div>
          ) : null}

          {item.thread.tags && item.thread.tags.length > 0 ? (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {item.thread.tags.map((tag) => (
                <ThreadTagChip key={tag} tag={tag} onClick={() => toggleSidebarTagFilter(tag)} />
              ))}
            </div>
          ) : null}

          <div className="mt-1 flex items-center justify-between gap-2 text-2xs text-muted-foreground">
            {/* One line high and wrapping: a name that does not fit is left out, not cut to "…". */}
            <span className="flex h-[1lh] min-w-0 flex-1 flex-wrap items-center gap-x-1 overflow-hidden">
              <span
                className={cn(
                  "max-w-full shrink-0 truncate font-semibold",
                  topicColor && projectIconColorClassName(topicColor),
                )}
              >
                {item.group?.name ?? item.projectTitle}
              </span>
              {item.isPrimaryHost ||
              (!item.group && item.projectTitle.includes(item.shortHost)) ? null : (
                <span className="shrink-0">· {item.shortHost}</span>
              )}
              {item.group ? (
                <span className="max-w-full shrink-0 truncate">· {item.projectTitle}</span>
              ) : null}
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
              {/* First, so the space it holds until hover never pushes the status off the edge. */}
              {modelName ? (
                <span className="hidden rounded bg-muted/60 px-1 py-0.5 font-mono text-[10px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 xl:inline">
                  {modelName.replace("gemini-4-", "g4-").replace("gpt-6.2-", "6.2-")}
                </span>
              ) : null}
              {item.isWorking && runStartedAt ? (
                <LiveElapsed startedAtIso={runStartedAt} />
              ) : item.isError ? (
                <span className="font-medium text-destructive">{tk(lang, "中断", "Failed")}</span>
              ) : isWaiting ? (
                <span className="font-semibold text-warning-foreground">
                  {item.thread.hasPendingApprovals
                    ? tk(lang, "待批准", "Approve")
                    : item.thread.hasActionableProposedPlan && !item.thread.hasPendingUserInput
                      ? tk(lang, "查看计划", "Review plan")
                      : tk(lang, "待回答", "Answer")}
                </span>
              ) : hasGreenDoneCheck ? (
                <span className="inline-flex items-center gap-1 font-medium text-success">
                  <CheckIcon className="size-3" />
                  {item.isUnseenDone ? tk(lang, "新完成", "Done") : tk(lang, "未查看", "Unread")}
                </span>
              ) : null}
              {item.isWorking ? null : <span>{formatAge(item.ageHours)}</span>}
              {item.openPrCount > 0 ? (
                <span className="inline-flex items-center gap-0.5">
                  <PullRequestGlyph.pullRequest className="size-2.5" />
                  {item.openPrCount}
                </span>
              ) : null}
              {item.thread.pinnedAt !== null ? <PinIcon className="size-2.5 opacity-80" /> : null}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

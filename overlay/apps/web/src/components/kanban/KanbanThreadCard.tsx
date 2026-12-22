/* oxlint-disable t3code/no-untranslated-copy, shadcn/no-arbitrary-values -- personal Chinese kanban fork */
import { type DragEvent, useEffect, useState } from "react";
import {
  CheckIcon,
  CircleCheckIcon,
  GitBranchIcon,
  PencilIcon,
  PinIcon,
  RotateCcwIcon,
  TagIcon,
  XIcon,
} from "lucide-react";

import { cn } from "~/lib/utils";
import { PullRequestGlyph } from "../pullRequest/pullRequestIcons";
import { projectIconTintClassName } from "../../projectIconColors";
import { ThreadTagChip, toggleSidebarTagFilter, usePickedTagColors } from "../sidebar/ThreadTags";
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

function LiveElapsedBadge({ startedAtIso }: { readonly startedAtIso: string }) {
  const lang = useKanbanLang();
  const [nowMs, setNowMs] = useState(() => Date.now());

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- ticks live elapsed run duration once per second while card is actively running
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const startMs = Date.parse(startedAtIso);
  if (!Number.isFinite(startMs)) return null;
  const elapsedSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const isLong = elapsedSec >= 600;

  return (
    <span
      className={cn(
        "rounded-md px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums",
        isLong ? "bg-warning/15 text-warning" : "bg-info/12 text-info",
      )}
      aria-label={
        isLong
          ? tk(lang, "已运行超过 10 分钟，建议点开确认是否卡住", "Running >10m, check if stalled")
          : undefined
      }
    >
      {isLong
        ? tk(
            lang,
            `耗时 ${formatElapsedCompact(elapsedSec)}`,
            `Slow ${formatElapsedCompact(elapsedSec)}`,
          )
        : formatElapsedCompact(elapsedSec)}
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
  const snippet = extractCardSnippet(item);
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
        "group relative cursor-pointer rounded-xl border bg-card px-3.5 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-150 hover:border-border/90 hover:shadow-sm",
        item.isError
          ? "border-border/55 border-l-2 border-l-destructive"
          : item.needsInput
            ? "border-border/55 border-l-2 border-l-warning"
            : item.isWorking
              ? "border-border/55 border-l-2 border-l-info"
              : hasGreenDoneCheck
                ? "border-border/55 border-l-2 border-l-success"
                : "border-border/55",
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
          {item.isWorking ? (
            <span className="mr-1.5 inline-block size-1.5 animate-pulse rounded-full bg-info align-middle" />
          ) : hasGreenDoneCheck ? (
            <CircleCheckIcon className="mr-1.5 inline-block size-3.5 align-[-2px] text-success" />
          ) : null}
          {item.thread.title || "(untitled)"}
        </div>
      )}

      {snippet || nonDefaultBranch ? (
        <div className="mt-1 flex items-center gap-2 truncate text-2xs">
          {snippet ? (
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
            <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-2xs text-muted-foreground/75">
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

      <div className="mt-2 flex items-center justify-between gap-2 text-2xs text-muted-foreground">
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          <span
            className="size-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: item.projectColor }}
          />
          <span className="truncate">{item.projectTitle}</span>
          <span className="shrink-0 opacity-60">· {item.shortHost}</span>
          <span className="shrink-0 opacity-60">· {formatAge(item.ageHours)}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {item.isWorking && runStartedAt ? (
            <LiveElapsedBadge startedAtIso={runStartedAt} />
          ) : item.isError ? (
            <span className="rounded-md bg-destructive/12 px-1.5 py-0.5 font-medium text-destructive">
              {tk(lang, "中断", "Failed")}
            </span>
          ) : item.needsInput ? (
            <span className="rounded-md bg-warning/12 px-1.5 py-0.5 font-medium text-warning">
              {tk(lang, "待确认", "Input")}
            </span>
          ) : hasGreenDoneCheck ? (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-success/12 px-1.5 py-0.5 font-medium text-success">
              <CircleCheckIcon className="size-2.5" />
              {item.isUnseenDone ? tk(lang, "新完成", "Done") : tk(lang, "未查看", "Unread")}
            </span>
          ) : null}
          {item.openPrCount > 0 ? (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-warning/12 px-1.5 py-0.5 font-medium text-warning">
              <PullRequestGlyph.pullRequest className="size-2.5" />
              {item.openPrCount}
            </span>
          ) : null}
          {item.thread.pinnedAt !== null ? (
            <PinIcon className="size-2.5 text-muted-foreground/80" />
          ) : null}
          {modelName ? (
            <span className="hidden rounded bg-muted/60 px-1 py-0.5 font-mono text-[10px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 xl:inline">
              {modelName.replace("gemini-4-", "g4-").replace("gpt-6.2-", "6.2-")}
            </span>
          ) : null}
        </span>
      </div>
    </div>
  );
}

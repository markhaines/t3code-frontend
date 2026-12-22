/* oxlint-disable t3code/no-untranslated-copy -- personal Chinese kanban fork */
import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import type { ScopedProjectRef } from "@t3tools/contracts";
import { PencilIcon, PlusIcon } from "lucide-react";

import { cn } from "~/lib/utils";
import { Button } from "../ui/button";
import { tk, useKanbanLang } from "./kanbanI18n";
import { type EnrichedThread, type ProjectSummaryEntry, formatAge } from "./kanbanTypes";

export interface KanbanProjectsViewProps {
  readonly projectSummaries: readonly ProjectSummaryEntry[];
  readonly previewKey: string | null;
  readonly editingThreadKey: string | null;
  readonly onNewThread: (projectRef: ScopedProjectRef) => void;
  readonly onSelectPreview: (key: string) => void;
  readonly onOpenFull: (item: EnrichedThread) => void;
  readonly onStartRename: (key: string) => void;
  readonly onCommitRename: (item: EnrichedThread, title: string) => void;
  readonly onCancelRename: () => void;
}

export function KanbanProjectsView({
  projectSummaries,
  previewKey,
  editingThreadKey,
  onNewThread,
  onSelectPreview,
  onOpenFull,
  onStartRename,
  onCommitRename,
  onCancelRename,
}: KanbanProjectsViewProps) {
  const lang = useKanbanLang();
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
        {projectSummaries.map((proj) => {
          const runCnt = proj.items.filter((i) => i.isWorking).length;
          const prCnt = proj.items.reduce((s, i) => s + i.openPrCount, 0);
          const errCnt = proj.items.filter((i) => i.isError || i.needsInput).length;
          return (
            <section
              key={proj.key}
              className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3.5 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: proj.color }}
                  />
                  <span className="truncate text-sm font-semibold text-foreground">
                    {proj.title}
                  </span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-2xs text-muted-foreground">
                    {proj.shortHost}
                  </span>
                </div>
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => onNewThread(scopeProjectRef(proj.environmentId, proj.projectId))}
                >
                  <PlusIcon className="size-3" />
                  {tk(lang, "新对话", "New thread")}
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-2xs text-muted-foreground">
                {runCnt > 0 ? (
                  <span className="rounded-full bg-info/15 px-2 py-0.5 font-medium text-info">
                    {tk(lang, `运行中 ${runCnt}`, `Running ${runCnt}`)}
                  </span>
                ) : null}
                {prCnt > 0 ? (
                  <span className="rounded-full bg-warning/15 px-2 py-0.5 font-medium text-warning">
                    {`Open PR ${prCnt}`}
                  </span>
                ) : null}
                {errCnt > 0 ? (
                  <span className="rounded-full bg-destructive/15 px-2 py-0.5 font-medium text-destructive">
                    {tk(lang, `待处理 ${errCnt}`, `Attention ${errCnt}`)}
                  </span>
                ) : null}
                <span>
                  {tk(lang, `活跃 ${proj.items.length}`, `${proj.items.length} active`)}
                </span>
              </div>

              <div className="flex flex-col divide-y divide-border/60 border-t border-border/60 pt-1">
                {proj.items.slice(0, 6).map((item) => {
                  const isEditingRow = editingThreadKey === item.key;
                  return (
                    <div
                      key={item.key}
                      onClick={() => {
                        if (!isEditingRow) onSelectPreview(item.key);
                      }}
                      onDoubleClick={() => {
                        if (!isEditingRow) onOpenFull(item);
                      }}
                      className={cn(
                        "group/proj-row flex cursor-pointer items-center justify-between gap-2 rounded px-1 py-1.5 text-xs transition-colors hover:text-primary",
                        previewKey === item.key ? "bg-primary/10 text-primary" : "",
                      )}
                    >
                      {isEditingRow ? (
                        <input
                          autoFocus
                          dir="auto"
                          aria-label="Edit thread name"
                          defaultValue={item.thread.title}
                          onClick={(e) => e.stopPropagation()}
                          onDoubleClick={(e) => e.stopPropagation()}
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
                          className="min-w-0 flex-1 rounded border border-primary/60 bg-background px-1.5 py-0.5 text-xs font-medium text-foreground outline-none"
                        />
                      ) : (
                        <span className="flex min-w-0 items-center gap-1.5 truncate">
                          {item.isWorking ? (
                            <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-info" />
                          ) : item.isError || item.needsInput ? (
                            <span className="size-1.5 shrink-0 rounded-full bg-warning" />
                          ) : null}
                          <span className="truncate font-medium">{item.thread.title}</span>
                        </span>
                      )}
                      <span
                        className="flex shrink-0 items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!isEditingRow ? (
                          <button
                            type="button"
                            aria-label="Rename thread"
                            onClick={() => onStartRename(item.key)}
                            className="hidden rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground group-hover/proj-row:inline-flex"
                          >
                            <PencilIcon className="size-3" />
                          </button>
                        ) : null}
                        <span className="text-2xs text-muted-foreground">
                          {formatAge(item.ageHours)}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export interface KanbanListViewProps {
  readonly items: readonly EnrichedThread[];
  readonly stale3dCandidates: readonly EnrichedThread[];
  readonly selectedKeys: ReadonlySet<string>;
  readonly previewKey: string | null;
  readonly editingThreadKey: string | null;
  readonly onSelectStale3d: () => void;
  readonly onBatchSettle: () => void;
  readonly onToggleSelectKey: (key: string) => void;
  readonly onSelectPreview: (key: string) => void;
  readonly onOpenFull: (item: EnrichedThread) => void;
  readonly onStartRename: (key: string) => void;
  readonly onCommitRename: (item: EnrichedThread, title: string) => void;
  readonly onCancelRename: () => void;
  readonly onSettle: (item: EnrichedThread) => void;
}

export function KanbanListView({
  items,
  stale3dCandidates,
  selectedKeys,
  previewKey,
  editingThreadKey,
  onSelectStale3d,
  onBatchSettle,
  onToggleSelectKey,
  onSelectPreview,
  onOpenFull,
  onStartRename,
  onCommitRename,
  onCancelRename,
  onSettle,
}: KanbanListViewProps) {
  const lang = useKanbanLang();
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-4">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-muted/40 px-3.5 py-2 text-xs">
          <span className="text-muted-foreground">
            {tk(
              lang,
              `活跃 ${items.length} 条 · 已勾选 ${selectedKeys.size}`,
              `${items.length} active · ${selectedKeys.size} selected`,
            )}
          </span>
          <div className="flex items-center gap-1.5">
            <Button size="xs" variant="outline" onClick={onSelectStale3d}>
              {tk(
                lang,
                `勾选 >3天 (${stale3dCandidates.length})`,
                `Select >3d (${stale3dCandidates.length})`,
              )}
            </Button>
            <Button size="xs" disabled={selectedKeys.size === 0} onClick={onBatchSettle}>
              {tk(lang, "批量归档", "Archive selected")}
            </Button>
          </div>
        </div>
        <div className="min-h-0 flex-1 divide-y divide-border/60 overflow-y-auto">
          {items.map((item) => {
            const checked = selectedKeys.has(item.key);
            const isEditingRow = editingThreadKey === item.key;
            return (
              <div
                key={item.key}
                onClick={() => {
                  if (!isEditingRow) onSelectPreview(item.key);
                }}
                onDoubleClick={() => {
                  if (!isEditingRow) onOpenFull(item);
                }}
                className={cn(
                  "group/list-row grid cursor-pointer grid-cols-[24px_minmax(0,1.6fr)_160px_80px_112px] items-center gap-3 px-3.5 py-2 text-xs hover:bg-muted/40",
                  previewKey === item.key ? "bg-primary/10" : "",
                )}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => onToggleSelectKey(item.key)}
                />
                {isEditingRow ? (
                  <input
                    autoFocus
                    dir="auto"
                    aria-label="Edit thread name"
                    defaultValue={item.thread.title}
                    onClick={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => e.stopPropagation()}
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
                    className="min-w-0 rounded border border-primary/60 bg-background px-1.5 py-0.5 text-xs font-medium text-foreground outline-none"
                  />
                ) : (
                  <span className="truncate font-medium text-foreground">{item.thread.title}</span>
                )}
                <span className="flex items-center gap-1.5 truncate text-muted-foreground">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: item.projectColor }}
                  />
                  {`${item.projectTitle} · ${item.shortHost}`}
                </span>
                <span className="text-right text-muted-foreground">{formatAge(item.ageHours)}</span>
                <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    aria-label="Rename thread"
                    onClick={() => onStartRename(item.key)}
                    className="rounded border border-border p-1 text-muted-foreground hover:text-foreground"
                  >
                    <PencilIcon className="size-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSettle(item)}
                    className="rounded border border-border px-2 py-0.5 text-2xs hover:border-success hover:text-success"
                  >
                    {tk(lang, "归档", "Archive")}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

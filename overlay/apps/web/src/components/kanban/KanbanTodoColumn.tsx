/* oxlint-disable shadcn/no-arbitrary-values -- compact card typography and hairline shadow */
import type { DragEvent } from "react";
import { CheckIcon, PanelLeftCloseIcon, PlayIcon, PlusIcon, Trash2Icon } from "lucide-react";

import { cn } from "~/lib/utils";
import { toastManager } from "../ui/toast";
import { getQueuedTodoAttachmentCount } from "./kanbanAttachments";
import { tk, useKanbanLang } from "./kanbanI18n";
import type { KanbanTodoItem, TodoColumnFilter } from "./kanbanStorage";
import { shortenHost } from "./kanbanTypes";

export interface KanbanTodoColumnProps {
  readonly dragActive: boolean;
  readonly onDragOver: (e: DragEvent) => void;
  readonly onDragLeave: () => void;
  readonly onDrop: (e: DragEvent) => void;
  readonly todoCategory: TodoColumnFilter;
  readonly onChangeCategory: (category: TodoColumnFilter) => void;
  readonly totalTodoCount: number;
  readonly highPriorityCount: number;
  readonly visibleTodos: readonly KanbanTodoItem[];
  readonly onOpenNewTask: () => void;
  readonly onCollapse: () => void;
  readonly onDragStartTodo: (e: DragEvent, todo: KanbanTodoItem) => void;
  readonly onDeleteTodo: (id: string) => void;
  readonly onLaunchTodo: (todo: KanbanTodoItem) => void;
}

export function KanbanTodoColumn({
  dragActive,
  onDragOver,
  onDragLeave,
  onDrop,
  todoCategory,
  onChangeCategory,
  totalTodoCount,
  highPriorityCount,
  visibleTodos,
  onOpenNewTask,
  onCollapse,
  onDragStartTodo,
  onDeleteTodo,
  onLaunchTodo,
}: KanbanTodoColumnProps) {
  const lang = useKanbanLang();

  return (
    <section
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={cn(
        "flex min-h-0 min-w-72 flex-col rounded-2xl border bg-muted/25 transition-colors",
        dragActive ? "border-primary ring-1 ring-primary" : "border-border/55",
      )}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 px-3.5 pt-3 pb-2">
        <span className="flex min-w-0 items-center gap-2 text-xs font-semibold tracking-tight text-foreground">
          <span className="size-2 shrink-0 rounded-full bg-muted-foreground/70" />
          <span className="truncate">{tk(lang, "待处理", "Todo")}</span>
          <span className="rounded-md bg-background/80 px-1.5 py-0.5 text-2xs font-medium tabular-nums text-muted-foreground">
            {visibleTodos.length}
          </span>
        </span>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            aria-label={tk(lang, "New task", "New task")}
            onClick={onOpenNewTask}
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
          >
            <PlusIcon className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label={tk(lang, "收起待处理列", "Collapse Todo column")}
            onClick={onCollapse}
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
          >
            <PanelLeftCloseIcon className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="flex shrink-0 flex-nowrap items-center gap-1 overflow-x-auto border-b border-border/50 px-3 pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(
          [
            ["all", tk(lang, "全部", "All"), totalTodoCount],
            ["high", tk(lang, "高优", "High"), highPriorityCount],
          ] as const
        ).map(([cat, label, cnt]) => (
          <button
            key={cat}
            type="button"
            onClick={() => onChangeCategory(cat)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-2xs transition-colors",
              todoCategory === cat
                ? "bg-card font-medium text-foreground shadow-2xs"
                : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
            )}
          >
            <span>{label}</span>
            <span className="tabular-nums opacity-65">{cnt}</span>
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2.5">
        {visibleTodos.map((todo) => {
          const attCount = getQueuedTodoAttachmentCount(todo.id);
          const modelTag = todo.modelSelection?.model
            ? todo.modelSelection.model.replace("gemini-4-", "g4-").replace("gpt-6.2-", "6.2-")
            : "";
          return (
            <div
              key={todo.id}
              draggable
              onDragStart={(e) => onDragStartTodo(e, todo)}
              className={cn(
                "group relative flex items-start gap-2.5 rounded-xl border border-border/65 bg-card px-3 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all hover:border-border hover:shadow-xs",
                todo.priority === "high" && "border-l-2 border-l-destructive",
              )}
            >
              <button
                type="button"
                aria-label={tk(lang, "标记完成并移除", "Mark done")}
                onClick={() => {
                  onDeleteTodo(todo.id);
                  toastManager.add({
                    type: "success",
                    title: tk(
                      lang,
                      `Todo done: ${todo.title.slice(0, 24)}`,
                      `Checked off: ${todo.title.slice(0, 24)}`,
                    ),
                  });
                }}
                className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-muted-foreground/40 text-transparent transition-colors hover:border-success hover:bg-success/15 hover:text-success"
              >
                <CheckIcon className="size-2.5" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[13px] leading-snug font-medium text-card-foreground">
                    {todo.title}
                  </span>
                  {todo.priority === "high" ? (
                    <span className="mt-1 size-1.5 shrink-0 rounded-full bg-destructive" />
                  ) : null}
                </div>
                {todo.prompt !== todo.title ? (
                  <p className="mt-1 line-clamp-2 text-2xs text-muted-foreground">{todo.prompt}</p>
                ) : null}
                <div className="mt-2 flex items-center justify-between gap-2 text-2xs text-muted-foreground">
                  <span className="flex min-w-0 items-center gap-1.5 truncate">
                    <span className="truncate">{`${todo.projectTitle} · ${shortenHost(todo.hostLabel)}`}</span>
                    {modelTag ? (
                      <span className="rounded bg-muted/70 px-1 py-0.5 font-mono text-[10px]">
                        {modelTag}
                      </span>
                    ) : null}
                    {attCount > 0 ? (
                      <span className="rounded bg-primary/10 px-1 py-0.5 text-[10px] font-medium text-primary">
                        {tk(lang, `附件 ${attCount}`, `${attCount} files`)}
                      </span>
                    ) : null}
                  </span>
                  <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => onLaunchTodo(todo)}
                      className="inline-flex items-center gap-0.5 rounded-md bg-primary px-2 py-0.5 text-2xs font-medium text-primary-foreground hover:opacity-90"
                    >
                      <PlayIcon className="size-2.5" />
                      {tk(lang, "交给AI", "Run")}
                    </button>
                    <button
                      type="button"
                      aria-label={tk(lang, "删除待办", "Delete todo")}
                      onClick={() => onDeleteTodo(todo.id)}
                      className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                    >
                      <Trash2Icon className="size-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {visibleTodos.length === 0 ? (
          <div className="flex flex-1 items-center justify-center py-12 text-xs text-muted-foreground/70">
            <span>{tk(lang, "暂无待处理任务，按 N 新建", "No queued tasks, press N to add")}</span>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/* oxlint-disable t3code/no-untranslated-copy -- personal Chinese kanban fork */
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import { FolderIcon, GitBranchIcon, ListPlusIcon, SendHorizontalIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "~/lib/utils";
import { Button } from "../ui/button";
import { toastManager } from "../ui/toast";
import {
  KanbanAttachButton,
  KanbanAttachmentTray,
  type KanbanStagedAttachment,
  extractClipboardFiles,
  extractDropFiles,
  revokeKanbanAttachments,
  stageKanbanFiles,
} from "./kanbanAttachments";
import { tk, useKanbanLang } from "./kanbanI18n";
import { KanbanModelPicker, loadLastKanbanModel } from "./KanbanModelPicker";
import type { KanbanPriority } from "./kanbanStorage";
import { KanbanVoiceButton } from "./KanbanVoiceButton";

export interface NewTaskProjectOption {
  readonly key: string;
  readonly environmentId: EnvironmentId;
  readonly projectId?: ProjectId | undefined;
  readonly projectTitle: string;
  readonly shortHost: string;
  readonly label: string;
}

export interface NewTaskDraftPayload {
  readonly title: string;
  readonly prompt: string;
  readonly projectKey: string;
  readonly priority: KanbanPriority;
  readonly modelSelection: ModelSelection | null;
  readonly attachments: readonly KanbanStagedAttachment[];
  readonly useWorktree?: boolean | undefined;
}

interface KanbanNewTaskModalProps {
  readonly projectOptions: readonly NewTaskProjectOption[];
  readonly defaultProjectKey: string;
  readonly onClose: () => void;
  readonly onQueueTask: (payload: NewTaskDraftPayload) => void;
  readonly onLaunchNow: (payload: NewTaskDraftPayload) => void;
}

export function KanbanNewTaskModal({
  projectOptions,
  defaultProjectKey,
  onClose,
  onQueueTask,
  onLaunchNow,
}: KanbanNewTaskModalProps) {
  const lang = useKanbanLang();
  const initialProjectKey = defaultProjectKey || projectOptions[0]?.key || "";
  const initialEnvId =
    projectOptions.find((p) => p.key === initialProjectKey)?.environmentId ?? null;

  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [projectKey, setProjectKey] = useState(initialProjectKey);
  const [priority, setPriority] = useState<KanbanPriority>("normal");
  const [useWorktree, setUseWorktree] = useState(false);
  const [modelSelection, setModelSelection] = useState<ModelSelection | null>(() =>
    loadLastKanbanModel(initialEnvId),
  );
  const [attachments, setAttachments] = useState<readonly KanbanStagedAttachment[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const attachmentsRef = useRef<readonly KanbanStagedAttachment[]>([]);
  const handedOffRef = useRef(false);
  const promptRef = useRef<HTMLTextAreaElement | null>(null);

  const selectedProject =
    projectOptions.find((p) => p.key === projectKey) ?? projectOptions[0] ?? null;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- revokes staged blob previews if modal closes without handing off
  useEffect(() => {
    return () => {
      if (!handedOffRef.current) {
        revokeKanbanAttachments(attachmentsRef.current);
      }
    };
  }, []);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- listens for Escape shortcut on window while modal is mounted
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (document.querySelector("[data-model-picker-content], [data-model-picker-option-menu]")) {
        return;
      }
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleProjectChange = (nextKey: string) => {
    setProjectKey(nextKey);
    const nextEnv = projectOptions.find((p) => p.key === nextKey)?.environmentId ?? null;
    if (nextEnv !== selectedProject?.environmentId) {
      setModelSelection(loadLastKanbanModel(nextEnv));
    }
  };

  const addFiles = async (rawFiles: readonly File[]) => {
    if (rawFiles.length === 0) return;
    const { added, warnings } = await stageKanbanFiles(rawFiles, attachmentsRef.current.length);
    for (const warning of warnings) {
      toastManager.add({ type: "error", title: warning });
    }
    if (added.length > 0) {
      setAttachments((prev) => {
        const next = [...prev, ...added];
        attachmentsRef.current = next;
        return next;
      });
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target) revokeKanbanAttachments([target]);
      const next = prev.filter((a) => a.id !== id);
      attachmentsRef.current = next;
      return next;
    });
  };

  const canSubmit =
    Boolean(selectedProject) &&
    (title.trim().length > 0 || prompt.trim().length > 0 || attachments.length > 0);

  const buildPayload = (): NewTaskDraftPayload => ({
    title: title.trim(),
    prompt: prompt.trim(),
    projectKey: selectedProject?.key ?? "",
    priority,
    modelSelection,
    attachments,
    useWorktree,
  });

  const handleQueue = () => {
    if (!canSubmit) return;
    handedOffRef.current = true;
    onQueueTask(buildPayload());
  };

  const handleLaunch = () => {
    if (!canSubmit) return;
    handedOffRef.current = true;
    onLaunchNow(buildPayload());
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="New task"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
          setDragOver(true);
        }}
        onDragLeave={(e) => {
          if (e.relatedTarget && e.currentTarget.contains(e.relatedTarget as Node)) return;
          setDragOver(false);
        }}
        onDrop={(e) => {
          const files = extractDropFiles(e.dataTransfer);
          if (files.length === 0) return;
          e.preventDefault();
          e.stopPropagation();
          setDragOver(false);
          void addFiles(files);
        }}
        className={cn(
          "flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border bg-card shadow-2xl ring-1 ring-border/25 transition-all",
          dragOver ? "border-primary ring-2 ring-primary/30" : "border-border/65",
        )}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 border-b border-border/55 px-6 py-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span>{tk(lang, "New task", "New task")}</span>
            {dragOver ? (
              <span className="rounded-full bg-primary/15 px-2 py-0.5 text-2xs font-medium text-primary">
                {tk(lang, "松开即可附加图片或文件", "Drop to attach files")}
              </span>
            ) : null}
          </div>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={tk(lang, "关闭新建弹窗", "Close new task modal")}
            onClick={onClose}
          >
            <XIcon className="size-4" />
          </Button>
        </div>

        {/* Main editor surface */}
        <div className="flex flex-col gap-3.5 px-6 py-5">
          <input
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.currentTarget.value)}
            onPaste={(e) => {
              const files = extractClipboardFiles(e.clipboardData);
              if (files.length > 0) {
                e.preventDefault();
                void addFiles(files);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                handleLaunch();
              }
            }}
            placeholder={tk(lang, "任务标题…", "Task title…")}
            className="w-full bg-transparent text-base font-semibold tracking-tight text-foreground outline-none placeholder:text-muted-foreground/55"
          />

          <textarea
            ref={promptRef}
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.currentTarget.value)}
            onPaste={(e) => {
              const files = extractClipboardFiles(e.clipboardData);
              if (files.length > 0) {
                e.preventDefault();
                void addFiles(files);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                handleLaunch();
              }
            }}
            placeholder={tk(
              lang,
              "补充细节，支持粘贴截图或拖入文件…",
              "Add details, paste screenshots, or drop files…",
            )}
            className="min-h-24 w-full resize-none rounded-xl border border-border/65 bg-muted/20 px-3.5 py-2.5 text-xs leading-relaxed text-foreground outline-none transition-colors placeholder:text-muted-foreground/65 focus:border-ring focus:bg-background"
          />

          {attachments.length > 0 ? (
            <KanbanAttachmentTray attachments={attachments} onRemove={removeAttachment} />
          ) : null}

          {/* Project, Model, Priority, Worktree controls */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <label className="inline-flex h-7.5 items-center gap-1.5 rounded-lg border border-border/80 bg-muted/40 px-2.5 text-xs text-foreground transition-colors hover:border-border hover:bg-muted/80">
              <FolderIcon className="size-3 shrink-0 text-muted-foreground" />
              <select
                value={selectedProject?.key ?? ""}
                onChange={(e) => handleProjectChange(e.currentTarget.value)}
                className="max-w-44 bg-transparent text-xs font-medium text-foreground outline-none"
              >
                {projectOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <KanbanModelPicker
              environmentId={selectedProject?.environmentId ?? null}
              value={modelSelection}
              onChange={setModelSelection}
              placement="top"
            />

            <div className="inline-flex h-7.5 items-center rounded-lg border border-border/70 bg-muted/35 p-0.5 text-2xs">
              {(
                [
                  ["high", tk(lang, "高优", "High")],
                  ["normal", tk(lang, "普通", "Normal")],
                  ["low", tk(lang, "低优", "Low")],
                ] as const
              ).map(([p, label]) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={cn(
                    "rounded-md px-2 py-0.5 font-medium transition-colors",
                    priority === p
                      ? p === "high"
                        ? "bg-destructive/15 text-destructive"
                        : "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setUseWorktree((v) => !v)}
              aria-label={tk(
                lang,
                "为本次任务新建独立 Git Worktree 分支",
                "Create isolated Git worktree branch for this task",
              )}
              className={cn(
                "inline-flex h-7.5 items-center gap-1 rounded-lg border px-2 text-2xs font-medium transition-colors",
                useWorktree
                  ? "border-primary/40 bg-primary/12 text-primary"
                  : "border-border/70 bg-muted/30 text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <GitBranchIcon className="size-3" />
              <span>{tk(lang, "新开 Worktree", "Worktree")}</span>
            </button>
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between gap-2 border-t border-border/55 bg-muted/15 px-6 py-3.5">
          <div className="flex items-center gap-1.5">
            <KanbanAttachButton
              label={tk(lang, "附件", "Attach")}
              onFilesSelected={(files) => void addFiles(files)}
            />
            {selectedProject ? (
              <KanbanVoiceButton
                environmentId={selectedProject.environmentId}
                projectId={selectedProject.projectId}
                projectName={selectedProject.projectTitle}
                ownerKey={`kanban-new-task:${selectedProject.key}`}
                value={prompt}
                textareaRef={promptRef}
                onChange={setPrompt}
                label={tk(lang, "New task", "New task")}
              />
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Button size="xs" variant="outline" disabled={!canSubmit} onClick={handleQueue}>
              <ListPlusIcon className="size-3.5" />
              {tk(lang, "加入待处理", "Queue in Todo")}
            </Button>
            <Button size="xs" disabled={!canSubmit} onClick={handleLaunch}>
              <SendHorizontalIcon className="size-3.5" />
              {tk(lang, "立即交给 AI", "Launch now")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

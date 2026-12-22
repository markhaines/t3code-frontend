/* oxlint-disable t3code/no-untranslated-copy -- community kanban frontend */
import {
  scopeThreadRef,
  scopedThreadKey,
} from "@t3tools/client-runtime/environment";
import type {
  EnvironmentProject,
  EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/models";
import { hasUnseenCompletion } from "@t3tools/client-runtime/state/thread-status";
import { isThreadWorking } from "@t3tools/client-runtime/state/thread-inbox";
import { effectiveSnoozed } from "@t3tools/client-runtime/state/thread-settled";
import {
  DEFAULT_SERVER_SETTINGS,
  type EnvironmentId,
  type ModelSelection,
  type ProjectId,
} from "@t3tools/contracts";
import { createModelSelection } from "@t3tools/shared/model";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";
import { useNavigate } from "@tanstack/react-router";
import { CheckCheckIcon, CircleCheckIcon } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent } from "react";

import { isEditableFocused } from "~/lib/editableFocus";
import { cn, newMessageId, newThreadId } from "~/lib/utils";
import { useNewThreadHandler } from "../../hooks/useHandleNewThread";
import { useNowMinute } from "../../hooks/useNowMinute";
import { getClientSettings } from "../../hooks/useSettings";
import { useThreadActions } from "../../hooks/useThreadActions";
import {
  deriveProviderInstanceEntries,
  isProviderInstancePickerReady,
  resolveProjectDefaultProviderModelSelection,
} from "../../providerInstances";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { useEnvironments } from "../../state/environments";
import { useProjects, useVisibleThreadShells } from "../../state/entities";
import { environmentServerConfigsAtom } from "../../state/server";
import { threadEnvironment } from "../../state/threads";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import { buildThreadRouteParams } from "../../threadRoutes";
import { DEFAULT_INTERACTION_MODE, DEFAULT_RUNTIME_MODE } from "../../types";
import { useUiStateStore } from "../../uiStateStore";
import { resolveThreadLastVisitedAt } from "../Sidebar.logic";
import { SidebarInset } from "../ui/sidebar";
import { toastManager } from "../ui/toast";
import { KanbanListView, KanbanProjectsView } from "./KanbanAltViews";
import {
  type KanbanStagedAttachment,
  deleteQueuedTodoAttachments,
  revokeKanbanAttachments,
  setQueuedTodoAttachments,
  takeQueuedTodoAttachments,
  uploadKanbanAttachmentsForTurn,
} from "./kanbanAttachments";
import { tk, useKanbanLang } from "./kanbanI18n";
import { KanbanHeaderBar } from "./KanbanHeaderBar";
import { loadLastKanbanModel } from "./KanbanModelPicker";
import { KanbanNewTaskModal, type NewTaskDraftPayload } from "./KanbanNewTaskModal";
import { KanbanPreviewDrawer } from "./KanbanPreviewDrawer";
import { KanbanThreadCard } from "./KanbanThreadCard";
import { KanbanTodoColumn } from "./KanbanTodoColumn";
import {
  COLLECTION_COLORS,
  consumePendingKanbanPreview,
  createKanbanId,
  loadKanbanCollections,
  loadKanbanPrefs,
  loadKanbanTodos,
  nowIsoString,
  playSoftNotificationTone,
  saveKanbanCollections,
  saveKanbanPrefs,
  saveKanbanTodos,
  subscribeKanbanPreviewRequest,
  type CollectionStatus,
  type KanbanCollection,
  type KanbanPrefs,
  type KanbanTodoItem,
} from "./kanbanStorage";
import {
  type BoardColumnId,
  type EnrichedThread,
  type ProjectSummaryEntry,
  SEVEN_DAYS_MS,
  formatAge,
  hashColor,
  isAutomatedThread,
  isCompletedRunStatus,
  shortenHost,
} from "./kanbanTypes";

export function KanbanPage() {
  const lang = useKanbanLang();
  const navigate = useNavigate();
  const { environments } = useEnvironments();
  const projects = useProjects();
  const rawThreads = useVisibleThreadShells();
  const threadLastVisitedAtById = useUiStateStore((state) => state.threadLastVisitedAtById);
  const nowIso = useNowMinute();
  const threadActions = useThreadActions();
  const handleNewThread = useNewThreadHandler();
  const startThreadTurn = useOrchestrationCommand(threadEnvironment.startTurn);
  const visitThreadCommand = useOrchestrationCommand(threadEnvironment.visit);
  const markThreadUnreadCommand = useOrchestrationCommand(threadEnvironment.markUnread);
  const updateThreadMetadata = useOrchestrationCommand(threadEnvironment.updateMetadata);

  const [prefs, setPrefs] = useState<KanbanPrefs>(loadKanbanPrefs);
  const [todos, setTodos] = useState<readonly KanbanTodoItem[]>(loadKanbanTodos);
  const [collections, setCollections] =
    useState<readonly KanbanCollection[]>(loadKanbanCollections);
  const [search, setSearch] = useState("");
  const [dragOverCol, setDragOverCol] = useState<BoardColumnId | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<ReadonlySet<string>>(new Set());

  const [addingTodo, setAddingTodo] = useState(false);

  const [addingCollection, setAddingCollection] = useState(false);
  const [col4Mode, setCol4Mode] = useState<"viewed" | "archived">("viewed");
  const [colName, setColName] = useState("");
  const [tagMenuThreadKey, setTagMenuThreadKey] = useState<string | null>(null);
  const [editingThreadKey, setEditingThreadKey] = useState<string | null>(null);
  const cardRenameHandledRef = useRef(false);
  const [previewKey, setPreviewKey] = useState<string | null>(() => consumePendingKanbanPreview());
  const prevRunningRef = useRef<ReadonlySet<string> | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- subscribes to imperative notification clicks that request opening a thread in the kanban modal
  useEffect(() => {
    return subscribeKanbanPreviewRequest((threadKey) => {
      setAddingTodo(false);
      setPreviewKey(threadKey);
    });
  }, []);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- registers board-level N (new task) and / (focus search) keyboard shortcuts while no modal is open
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        addingTodo ||
        previewKey !== null ||
        editingThreadKey !== null ||
        addingCollection
      ) {
        return;
      }
      if (isEditableFocused()) return;
      if (event.key === "n" || event.key === "N") {
        event.preventDefault();
        setAddingTodo(true);
      } else if (event.key === "/") {
        event.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addingTodo, previewKey, editingThreadKey, addingCollection]);

  const updatePrefs = (patch: Partial<KanbanPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveKanbanPrefs(next);
      return next;
    });
  };

  const envLabelMap = new Map<EnvironmentId, string>();
  for (const env of environments) {
    envLabelMap.set(env.environmentId, env.label);
  }

  const activeProjects = projects
    .filter((p) => p.archivedAt == null)
    .map((p) => ({
      project: p,
      key: `${p.environmentId}:${p.id}`,
      hostLabel: envLabelMap.get(p.environmentId) ?? "Local",
      color: hashColor(`${p.environmentId}:${p.id}`),
    }));

  const projectMap = new Map<
    string,
    { project: EnvironmentProject; hostLabel: string; color: string }
  >();
  for (const entry of activeProjects) {
    projectMap.set(entry.key, entry);
  }

  const defaultNewTaskProjectKey =
    (prefs.projectFilter !== "ALL" && projectMap.has(prefs.projectFilter)
      ? prefs.projectFilter
      : "") ||
    activeProjects.find(
      (p) => prefs.envFilter === "ALL" || p.project.environmentId === prefs.envFilter,
    )?.key ||
    activeProjects[0]?.key ||
    "";

  const nowMs = Date.parse(nowIso);
  const enrichedThreads: EnrichedThread[] = [];
  for (const thread of rawThreads) {
    if (thread.archivedAt !== null || thread.deletedAt !== null) continue;
    const key = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
    const pEntry = projectMap.get(`${thread.environmentId}:${thread.projectId}`);
    const hostLabel = pEntry?.hostLabel ?? envLabelMap.get(thread.environmentId) ?? "Local";
    const isWorking = isThreadWorking(thread);
    const isSettled = thread.settledOverride === "settled";
    const isSnoozed = effectiveSnoozed(thread, { now: nowIso });
    const activityCandidates = [
      thread.latestRun?.completedAt,
      thread.latestRun?.startedAt,
      thread.latestRun?.requestedAt,
      thread.latestUserMessageAt,
      thread.updatedAt,
      thread.createdAt,
    ];
    let updatedMs = 0;
    for (const candidate of activityCandidates) {
      if (!candidate) continue;
      const parsed = Date.parse(candidate);
      if (Number.isFinite(parsed) && parsed > updatedMs) {
        updatedMs = parsed;
      }
    }
    if (updatedMs === 0) updatedMs = nowMs;
    const ageHours = Math.max(0, (nowMs - updatedMs) / 3_600_000);

    if ((isSettled || isSnoozed) && nowMs - updatedMs > SEVEN_DAYS_MS) {
      continue;
    }

    const status = thread.runtime?.status ?? thread.latestRun?.status ?? "";
    const isError =
      status === "interrupted" || status === "failed" || Boolean(thread.runtime?.lastError);
    const needsInput =
      thread.hasPendingApprovals ||
      thread.hasPendingUserInput ||
      thread.pendingSubagentRequest != null ||
      thread.hasActionableProposedPlan;
    const openPrCount = thread.pullRequests.filter((pr) => pr.snapshot?.state === "open").length;
    const isAuto = isAutomatedThread(thread);
    const lastVisitedAt = resolveThreadLastVisitedAt(
      thread.lastVisitedAt,
      threadLastVisitedAtById[key],
    );
    const isUnseenDone = hasUnseenCompletion({ latestRun: thread.latestRun, lastVisitedAt });
    const isNeverVisitedDone = !lastVisitedAt && isCompletedRunStatus(thread);

    const needsAttention = needsInput || isError || isUnseenDone || isNeverVisitedDone;
    const column: "running" | "confirm" | "viewed" | "archived" =
      isSettled || isSnoozed
        ? "archived"
        : isWorking
          ? "running"
          : needsAttention
            ? "confirm"
            : "viewed";

    enrichedThreads.push({
      key,
      thread,
      projectTitle: pEntry?.project.title ?? "Uncategorised",
      projectColor: pEntry?.color ?? hashColor(String(thread.projectId)),
      workspaceRoot: pEntry?.project.workspaceRoot ?? null,
      hostLabel,
      shortHost: shortenHost(hostLabel),
      isWorking,
      isSettled,
      isSnoozed,
      isAuto,
      isUnseenDone,
      isNeverVisitedDone,
      needsInput,
      isError,
      openPrCount,
      updatedMs,
      ageHours,
      column,
    });
  }

  const comparePinnedThenRecent = (a: EnrichedThread, b: EnrichedThread) => {
    const pinDiff = Number(b.thread.pinnedAt !== null) - Number(a.thread.pinnedAt !== null);
    if (pinDiff !== 0) return pinDiff;
    return b.updatedMs - a.updatedMs;
  };

  enrichedThreads.sort(comparePinnedThenRecent);

  const runningSignature = enrichedThreads
    .filter((t) => t.column === "running")
    .map((t) => t.key)
    .join("|");
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- fires fallback toastManager notification only when native T3 in-app notifications are off so completions never double-toast
  useEffect(() => {
    const currentRunning = new Set(runningSignature ? runningSignature.split("|") : []);
    const nativeInAppHandlesIt =
      getClientSettings().inAppNotificationsEnabled &&
      document.visibilityState === "visible" &&
      document.hasFocus();
    if (prevRunningRef.current !== null && prefs.notifyOnReview && !nativeInAppHandlesIt) {
      for (const prevKey of prevRunningRef.current) {
        if (!currentRunning.has(prevKey)) {
          const item = enrichedThreads.find((t) => t.key === prevKey);
          if (item && item.column === "confirm") {
            const openCompletedModal = () => {
              setAddingTodo(false);
              setPreviewKey(item.key);
            };
            const toastId = toastManager.add({
              type: item.isError ? "error" : "info",
              title: item.isError ? "Thread stopped with an error" : "Done, waiting for your review",
              description: `${item.projectTitle} · ${item.thread.title}`,
              data: {
                hideCopyButton: true,
                onCardClick: () => {
                  toastManager.close(toastId);
                  openCompletedModal();
                },
              },
              actionProps: {
                children: "View",
                onClick: () => {
                  toastManager.close(toastId);
                  openCompletedModal();
                },
              },
            });
            playSoftNotificationTone();
          }
        }
      }
    }
    prevRunningRef.current = currentRunning;
  }, [runningSignature, prefs.notifyOnReview, enrichedThreads]);

  const activeCollection = collections.find((c) => c.id === prefs.collectionFilter) ?? null;

  const q = search.trim().toLowerCase();
  const colKeys = activeCollection ? new Set(activeCollection.threadKeys) : null;
  const filteredThreads = enrichedThreads.filter((item) => {
    if (prefs.scope === "human" && item.isAuto) return false;
    if (prefs.scope === "auto" && !item.isAuto) return false;
    if (prefs.envFilter !== "ALL" && item.thread.environmentId !== prefs.envFilter) return false;
    if (
      prefs.projectFilter !== "ALL" &&
      `${item.thread.environmentId}:${item.thread.projectId}` !== prefs.projectFilter
    ) {
      return false;
    }
    if (colKeys && !colKeys.has(item.key)) return false;
    if (q) {
      const prText = item.thread.pullRequests.map((p) => `#${p.number}`).join(" ");
      const hay =
        `${item.thread.title} ${item.projectTitle} ${item.hostLabel} ${item.thread.branch ?? ""} ${prText}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredTodos = todos.filter((todo) => {
    if (prefs.envFilter !== "ALL" && todo.environmentId !== prefs.envFilter) return false;
    if (
      prefs.projectFilter !== "ALL" &&
      `${todo.environmentId}:${todo.projectId}` !== prefs.projectFilter
    ) {
      return false;
    }
    if (q && !`${todo.title} ${todo.prompt} ${todo.projectTitle}`.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const runningItems = filteredThreads
    .filter((t) => t.column === "running")
    .sort(comparePinnedThenRecent);
  const confirmItems = filteredThreads
    .filter((t) => t.column === "confirm")
    .sort(comparePinnedThenRecent);
  const viewedItems = filteredThreads
    .filter(
      (t) =>
        t.column === "viewed" &&
        (!prefs.hideStale48h ||
          t.ageHours <= 48 ||
          t.openPrCount > 0 ||
          t.thread.pinnedAt !== null),
    )
    .sort(comparePinnedThenRecent);
  const archivedItems = filteredThreads
    .filter((t) => t.column === "archived")
    .sort(comparePinnedThenRecent);
  const stale3dCandidates = viewedItems.filter(
    (t) => t.ageHours > 72 && t.thread.pinnedAt === null && t.openPrCount === 0,
  );

  const openThread = (thread: EnvironmentThreadShell) => {
    void navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(scopeThreadRef(thread.environmentId, thread.id)),
    });
  };

  const handleRenameThread = async (item: EnrichedThread, rawTitle: string): Promise<boolean> => {
    const trimmed = rawTitle.trim();
    if (!trimmed) {
      toastManager.add({ type: "warning", title: "Thread name cannot be empty" });
      return false;
    }
    if (trimmed === item.thread.title.trim()) {
      return true;
    }
    const result = await updateThreadMetadata({
      environmentId: item.thread.environmentId,
      input: { threadId: item.thread.id, title: trimmed },
    });
    if (result._tag === "Failure") {
      toastManager.add({
        type: "error",
        title: "Rename failed",
        description: "Check that machine is connected, then try again",
      });
      return false;
    }
    return true;
  };

  const startCardRename = (key: string) => {
    cardRenameHandledRef.current = false;
    setEditingThreadKey(key);
  };

  const cancelCardRename = () => {
    cardRenameHandledRef.current = true;
    setEditingThreadKey(null);
  };

  const commitCardRename = (item: EnrichedThread, rawTitle: string) => {
    if (cardRenameHandledRef.current) return;
    cardRenameHandledRef.current = true;
    setEditingThreadKey(null);
    void handleRenameThread(item, rawTitle);
  };

  const handleMarkThreadViewed = (item: EnrichedThread) => {
    const visitedAt = nowIsoString();
    useUiStateStore.getState().markThreadVisited(item.key, visitedAt);
    void visitThreadCommand({
      environmentId: item.thread.environmentId,
      input: { threadId: item.thread.id, visitedAt },
    });
  };

  const handleMarkThreadUnread = (item: EnrichedThread) => {
    void markThreadUnreadCommand({
      environmentId: item.thread.environmentId,
      input: { threadId: item.thread.id },
    });
  };

  const handleSettle = (item: EnrichedThread) => {
    void threadActions.settleThread(scopeThreadRef(item.thread.environmentId, item.thread.id));
  };

  const handleUnsettle = (item: EnrichedThread) => {
    if (item.isSnoozed) {
      void threadActions.unsnoozeThread(scopeThreadRef(item.thread.environmentId, item.thread.id));
    } else {
      void threadActions.unsettleThread(scopeThreadRef(item.thread.environmentId, item.thread.id));
    }
  };

  const handleTogglePin = (item: EnrichedThread) => {
    const ref = scopeThreadRef(item.thread.environmentId, item.thread.id);
    if (item.thread.pinnedAt !== null) {
      void threadActions.unpinThread(ref);
    } else {
      void threadActions.pinThread(ref);
    }
  };

  const handleBatchSettleStale = async () => {
    if (stale3dCandidates.length === 0) return;
    const count = stale3dCandidates.length;
    await Promise.all(
      stale3dCandidates.map(async (item) => {
        await threadActions.settleThread(scopeThreadRef(item.thread.environmentId, item.thread.id));
      }),
    );
    toastManager.add({
      type: "success",
      title: `Archived ${count} threads older than 3 days`,
    });
  };

  const handleBatchSelected = async () => {
    const targets = filteredThreads.filter((t) => selectedKeys.has(t.key));
    if (targets.length === 0) return;
    await Promise.all(
      targets.map(async (item) => {
        const ref = scopeThreadRef(item.thread.environmentId, item.thread.id);
        await threadActions.settleThread(ref);
      }),
    );
    setSelectedKeys(new Set());
    toastManager.add({
      type: "success",
      title: `Archived ${targets.length} threads`,
    });
  };

  const resolveDirectDispatchModel = (
    environmentId: EnvironmentId,
    project: EnvironmentProject | null,
    explicit: ModelSelection | null | undefined,
  ): ModelSelection | null => {
    const serverConfig = appAtomRegistry.get(environmentServerConfigsAtom).get(environmentId);
    const providers = serverConfig?.providers ?? [];
    const entries = deriveProviderInstanceEntries(providers);

    const isValidOnEnv = (sel: ModelSelection | null | undefined): sel is ModelSelection => {
      if (!sel || !sel.model) return false;
      if (entries.length === 0) return true;
      return entries.some(
        (e) =>
          e.instanceId === sel.instanceId &&
          (e.enabled || isProviderInstancePickerReady(e)) &&
          e.models.some((m) => m.slug === sel.model),
      );
    };

    if (isValidOnEnv(explicit)) return explicit;
    const saved = loadLastKanbanModel(environmentId);
    if (isValidOnEnv(saved)) return saved;

    const settings = serverConfig?.settings ?? DEFAULT_SERVER_SETTINGS;
    const projSettings = resolveProjectSettings(settings, project?.id ?? null, project);
    if (isValidOnEnv(projSettings.settings.defaultModelSelection)) {
      return projSettings.settings.defaultModelSelection;
    }

    const fallback = resolveProjectDefaultProviderModelSelection(
      providers,
      settings,
      project?.id ?? null,
    );
    if (isValidOnEnv(fallback)) return fallback;

    const firstReady = entries.find(
      (e) => (isProviderInstancePickerReady(e) || e.enabled) && e.models.length > 0,
    );
    if (firstReady) {
      const m = firstReady.models.find((x) => x.isDefault) ?? firstReady.models[0];
      if (m) return createModelSelection(firstReady.instanceId, m.slug);
    }
    return explicit ?? saved ?? null;
  };

  const dispatchDirectKanbanThread = async (input: {
    readonly environmentId: EnvironmentId;
    readonly projectId: ProjectId;
    readonly project: EnvironmentProject | null;
    readonly projectTitle: string;
    readonly title: string;
    readonly prompt: string;
    readonly modelSelection?: ModelSelection | null | undefined;
    readonly attachments?: readonly KanbanStagedAttachment[] | undefined;
    readonly useWorktree?: boolean | undefined;
  }): Promise<ReturnType<typeof newThreadId> | null> => {
    const attachments = input.attachments ?? [];
    const modelSelection = resolveDirectDispatchModel(
      input.environmentId,
      input.project,
      input.modelSelection,
    );
    if (!modelSelection) {
      revokeKanbanAttachments(attachments);
      toastManager.add({
        type: "error",
        title: "No models available on that machine",
        description: "Check that machine is connected, or pick a model in the dialog",
      });
      return null;
    }

    const serverConfig = appAtomRegistry.get(environmentServerConfigsAtom).get(input.environmentId);
    const settings = serverConfig?.settings ?? DEFAULT_SERVER_SETTINGS;
    const runtimeMode =
      resolveProjectSettings(settings, input.project?.id ?? null, input.project).settings
        .defaultRuntimeMode ?? DEFAULT_RUNTIME_MODE;

    const threadId = newThreadId();
    const createdAt = nowIsoString();
    const cleanTitle = input.title.trim().slice(0, 80) || "New board task";
    const prepareWorktree =
      input.useWorktree && input.project?.workspaceRoot
        ? {
            prepareWorktree: {
              projectCwd: input.project.workspaceRoot,
              baseBranch: "HEAD",
            },
            runSetupScript: true,
          }
        : {};

    try {
      const uploadedAttachments = await uploadKanbanAttachmentsForTurn(
        input.environmentId,
        attachments,
      );
      const result = await startThreadTurn({
        environmentId: input.environmentId,
        input: {
          threadId,
          message: {
            messageId: newMessageId(),
            role: "user",
            text: input.prompt.trim() || cleanTitle,
            attachments: uploadedAttachments,
          },
          modelSelection,
          titleSeed: cleanTitle,
          runtimeMode,
          interactionMode: DEFAULT_INTERACTION_MODE,
          dispatchMode: "queue",
          bootstrap: {
            createThread: {
              projectId: input.projectId,
              title: cleanTitle,
              modelSelection,
              runtimeMode,
              interactionMode: DEFAULT_INTERACTION_MODE,
              branch: null,
              worktreePath: null,
              createdAt,
            },
            ...prepareWorktree,
          },
          createdAt,
        },
      });
      if (result._tag === "Failure") {
        toastManager.add({
          type: "error",
          title: "Could not start",
          description: `Could not send a message in "${input.projectTitle}", check that machine is connected`,
        });
        return null;
      }
      for (const att of attachments) {
        if (att.type === "image" && att.previewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(att.previewUrl);
        }
      }
      return threadId;
    } catch (err) {
      toastManager.add({
        type: "error",
        title: "Attachment upload or start failed",
        description: err instanceof Error ? err.message : "Please try again later",
      });
      return null;
    }
  };

  const handleQueueNewTask = (payload: NewTaskDraftPayload) => {
    const title =
      payload.title ||
      (payload.attachments.length > 0
        ? `Handle attachment: ${payload.attachments[0]!.name}`
        : payload.prompt.slice(0, 48));
    if (!title) return;
    const proj = projectMap.get(payload.projectKey) ?? activeProjects[0];
    if (!proj) {
      revokeKanbanAttachments(payload.attachments);
      toastManager.add({ type: "error", title: "Add at least one project in T3 first" });
      return;
    }
    const item: KanbanTodoItem = {
      id: createKanbanId("todo"),
      title,
      prompt: payload.prompt || title,
      environmentId: proj.project.environmentId,
      projectId: proj.project.id,
      projectTitle: proj.project.title,
      hostLabel: proj.hostLabel,
      priority: payload.priority,
      modelSelection: payload.modelSelection,
      createdAt: nowIsoString(),
    };
    if (payload.attachments.length > 0) {
      setQueuedTodoAttachments(item.id, payload.attachments);
    }
    const next = [item, ...todos];
    setTodos(next);
    saveKanbanTodos(next);
    setAddingTodo(false);
    updatePrefs({ showTodoColumn: true });
    toastManager.add({ type: "success", title: `Added to Todo: ${title.slice(0, 24)}` });
  };

  const handleLaunchNewTaskNow = async (payload: NewTaskDraftPayload) => {
    const proj = projectMap.get(payload.projectKey) ?? activeProjects[0];
    if (!proj) {
      revokeKanbanAttachments(payload.attachments);
      toastManager.add({ type: "error", title: "Add at least one project in T3 first" });
      return;
    }
    const cleanTitle =
      payload.title ||
      (payload.attachments.length > 0
        ? `Handle attachment: ${payload.attachments[0]!.name}`
        : payload.prompt.slice(0, 48));
    const prompt =
      payload.prompt && payload.title && payload.prompt !== payload.title
        ? `${payload.title}\n\n${payload.prompt}`
        : payload.prompt || payload.title || "Please look at the attached images or files.";
    setAddingTodo(false);
    const createdThreadId = await dispatchDirectKanbanThread({
      environmentId: proj.project.environmentId,
      projectId: proj.project.id,
      project: proj.project,
      projectTitle: proj.project.title,
      title: cleanTitle,
      prompt,
      modelSelection: payload.modelSelection,
      attachments: payload.attachments,
      useWorktree: payload.useWorktree,
    });
    if (createdThreadId) {
      toastManager.add({
        type: "success",
        title: tk(
          lang,
          `Sent: ${cleanTitle.slice(0, 24)}`,
          `Dispatched: ${cleanTitle.slice(0, 24)}`,
        ),
        description: payload.useWorktree
          ? tk(
              lang,
              `${proj.project.title} · 正在初始化独立 Worktree 并执行`,
              `${proj.project.title} · Preparing isolated worktree`,
            )
          : tk(
              lang,
              `${proj.project.title} · now in Running`,
              `${proj.project.title} · Moved to Running`,
            ),
      });
    }
  };

  const handleDeleteTodo = (id: string) => {
    deleteQueuedTodoAttachments(id);
    const next = todos.filter((t) => t.id !== id);
    setTodos(next);
    saveKanbanTodos(next);
  };

  const handleLaunchTodo = async (todo: KanbanTodoItem) => {
    const queuedAtts = takeQueuedTodoAttachments(todo.id);
    const proj = projectMap.get(`${todo.environmentId}:${todo.projectId}`) ?? null;
    const createdThreadId = await dispatchDirectKanbanThread({
      environmentId: todo.environmentId,
      projectId: todo.projectId,
      project: proj?.project ?? null,
      projectTitle: todo.projectTitle,
      title: todo.title,
      prompt: todo.prompt,
      modelSelection: todo.modelSelection,
      attachments: queuedAtts,
    });
    if (createdThreadId) {
      const next = todos.filter((t) => t.id !== todo.id);
      setTodos(next);
      saveKanbanTodos(next);
      toastManager.add({
        type: "success",
        title: `Sent: ${todo.title.slice(0, 24)}`,
        description: `${todo.projectTitle} · now in Running`,
      });
    } else if (queuedAtts.length > 0) {
      setQueuedTodoAttachments(todo.id, queuedAtts);
    }
  };

  const handleCreateCollection = () => {
    const name = colName.trim();
    if (!name) return;
    const nextCol: KanbanCollection = {
      id: createKanbanId("col"),
      name,
      color: COLLECTION_COLORS[collections.length % COLLECTION_COLORS.length]!,
      status: "in_progress",
      threadKeys: [],
      notes: "",
      updatedAt: nowIsoString(),
    };
    const next = [...collections, nextCol];
    setCollections(next);
    saveKanbanCollections(next);
    setColName("");
    setAddingCollection(false);
  };

  const handleToggleThreadInCollection = (colId: string, threadKey: string) => {
    const next = collections.map((c) => {
      if (c.id !== colId) return c;
      const has = c.threadKeys.includes(threadKey);
      return {
        ...c,
        threadKeys: has
          ? c.threadKeys.filter((k) => k !== threadKey)
          : [...c.threadKeys, threadKey],
        updatedAt: nowIsoString(),
      };
    });
    setCollections(next);
    saveKanbanCollections(next);
  };

  const handleCycleCollectionStatus = (colId: string) => {
    const order: readonly CollectionStatus[] = ["planned", "in_progress", "review", "done"];
    const next = collections.map((c) => {
      if (c.id !== colId) return c;
      const idx = order.indexOf(c.status);
      return {
        ...c,
        status: order[(idx + 1) % order.length]!,
        updatedAt: nowIsoString(),
      };
    });
    setCollections(next);
    saveKanbanCollections(next);
  };

  const handleDeleteCollection = (colId: string) => {
    const next = collections.filter((c) => c.id !== colId);
    setCollections(next);
    saveKanbanCollections(next);
    if (prefs.collectionFilter === colId) {
      updatePrefs({ collectionFilter: "ALL" });
    }
  };

  const onDragStartThread = (e: DragEvent, item: EnrichedThread) => {
    e.dataTransfer.setData("application/x-t3k-kind", "thread");
    e.dataTransfer.setData("application/x-t3k-id", item.key);
    e.dataTransfer.effectAllowed = "move";
  };

  const onDragStartTodo = (e: DragEvent, todo: KanbanTodoItem) => {
    e.dataTransfer.setData("application/x-t3k-kind", "todo");
    e.dataTransfer.setData("application/x-t3k-id", todo.id);
    e.dataTransfer.effectAllowed = "move";
  };

  const onDropColumn = (e: DragEvent, targetCol: BoardColumnId) => {
    e.preventDefault();
    setDragOverCol(null);
    const kind = e.dataTransfer.getData("application/x-t3k-kind");
    const id = e.dataTransfer.getData("application/x-t3k-id");
    if (!kind || !id) return;

    if (kind === "todo") {
      const todo = todos.find((t) => t.id === id);
      if (!todo) return;
      if (targetCol === "running") {
        void handleLaunchTodo(todo);
      } else if (targetCol === "viewed" && col4Mode === "archived") {
        handleDeleteTodo(todo.id);
        toastManager.add({ type: "success", title: `Todo done: ${todo.title.slice(0, 24)}` });
      }
      return;
    }

    if (kind === "thread") {
      const item = enrichedThreads.find((t) => t.key === id);
      if (!item) return;
      if (targetCol === "viewed") {
        if (col4Mode === "archived" && item.column !== "archived") {
          handleSettle(item);
        } else if (item.column === "confirm") {
          handleMarkThreadViewed(item);
        }
      } else if (targetCol === "confirm") {
        if (item.column === "archived") {
          handleUnsettle(item);
        } else if (item.column === "viewed") {
          handleMarkThreadUnread(item);
        }
      }
    }
  };

  const envCounts = new Map<string, number>();
  for (const item of enrichedThreads) {
    if (item.column === "archived") continue;
    if (prefs.scope === "human" && item.isAuto) continue;
    if (prefs.scope === "auto" && !item.isAuto) continue;
    envCounts.set(item.thread.environmentId, (envCounts.get(item.thread.environmentId) ?? 0) + 1);
  }

  const projectSummariesMap = new Map<string, ProjectSummaryEntry>();
  for (const item of filteredThreads) {
    if (item.column === "archived") continue;
    const key = `${item.thread.environmentId}:${item.thread.projectId}`;
    let entry = projectSummariesMap.get(key);
    if (!entry) {
      entry = {
        key,
        title: item.projectTitle,
        shortHost: item.shortHost,
        color: item.projectColor,
        environmentId: item.thread.environmentId,
        projectId: item.thread.projectId,
        items: [],
      };
      projectSummariesMap.set(key, entry);
    }
    entry.items.push(item);
  }
  const projectSummaries = [...projectSummariesMap.values()].sort((a, b) => {
    const latestA = a.items.reduce((max, item) => Math.max(max, item.updatedMs), 0);
    const latestB = b.items.reduce((max, item) => Math.max(max, item.updatedMs), 0);
    return latestB - latestA;
  });

  const todoCounts = {
    all: filteredTodos.length,
    high: filteredTodos.filter((i) => i.priority === "high").length,
  };

  const visibleManualTodos = filteredTodos.filter((todo) => {
    if (prefs.todoCategory === "high") return todo.priority === "high";
    return true;
  });

  const col4Items = col4Mode === "archived" ? archivedItems : viewedItems;
  const orderedVisibleThreads = [...runningItems, ...confirmItems, ...col4Items];
  const previewItem = previewKey
    ? (enrichedThreads.find((t) => t.key === previewKey) ?? null)
    : null;
  const previewIndex = previewItem
    ? orderedVisibleThreads.findIndex((t) => t.key === previewItem.key)
    : -1;

  const stepPreview = (delta: number) => {
    if (orderedVisibleThreads.length === 0 || previewIndex < 0) return;
    const nextIdx =
      (previewIndex + delta + orderedVisibleThreads.length) % orderedVisibleThreads.length;
    const target = orderedVisibleThreads[nextIdx];
    if (target) setPreviewKey(target.key);
  };

  const selectThreadPreview = (key: string) => {
    setPreviewKey(key);
  };

  const handleSettleAndNext = (item: EnrichedThread) => {
    const remainingConfirm = confirmItems.filter((t) => t.key !== item.key);
    handleSettle(item);
    setPreviewKey(remainingConfirm[0]?.key ?? null);
  };

  const handleMarkViewedAndNext = (item: EnrichedThread) => {
    const remainingConfirm = confirmItems.filter((t) => t.key !== item.key);
    handleMarkThreadViewed(item);
    setPreviewKey(remainingConfirm[0]?.key ?? null);
  };

  const clearableConfirmItems = confirmItems.filter((t) => !t.isError && !t.needsInput);
  const handleMarkAllConfirmViewed = () => {
    if (clearableConfirmItems.length === 0) return;
    const visitedAt = nowIsoString();
    for (const item of clearableConfirmItems) {
      useUiStateStore.getState().markThreadVisited(item.key, visitedAt);
      void visitThreadCommand({
        environmentId: item.thread.environmentId,
        input: { threadId: item.thread.id, visitedAt },
      });
    }
    toastManager.add({
      type: "success",
      title: tk(
        lang,
        `已将 ${clearableConfirmItems.length} 条完成项标为已看`,
        `Marked ${clearableConfirmItems.length} completed threads as viewed`,
      ),
    });
  };

  const renderThreadCard = (item: EnrichedThread) => (
    <KanbanThreadCard
      key={item.key}
      item={item}
      isSelected={previewKey === item.key}
      isEditing={editingThreadKey === item.key}
      collections={collections}
      tagMenuOpen={tagMenuThreadKey === item.key}
      onDragStart={onDragStartThread}
      onSelectPreview={selectThreadPreview}
      onOpenFull={(target) => openThread(target.thread)}
      onSettle={handleSettle}
      onUnsettle={handleUnsettle}
      onStartRename={startCardRename}
      onCommitRename={commitCardRename}
      onCancelRename={cancelCardRename}
      onTogglePin={handleTogglePin}
      onToggleTagMenu={(key) => setTagMenuThreadKey((cur) => (cur === key ? null : key))}
      onCloseTagMenu={() => setTagMenuThreadKey(null)}
      onToggleCollection={handleToggleThreadInCollection}
    />
  );

  return (
    <SidebarInset className="flex h-dvh min-w-0 flex-col overflow-hidden">
      <KanbanHeaderBar
        prefs={prefs}
        updatePrefs={updatePrefs}
        search={search}
        setSearch={setSearch}
        searchInputRef={searchInputRef}
        environments={environments}
        envCounts={envCounts}
        activeProjects={activeProjects}
        collections={collections}
        addingCollection={addingCollection}
        setAddingCollection={setAddingCollection}
        colName={colName}
        setColName={setColName}
        onCreateCollection={handleCreateCollection}
        onCycleCollectionStatus={handleCycleCollectionStatus}
        onDeleteCollection={handleDeleteCollection}
        onOpenNewTask={() => setAddingTodo(true)}
        todoCollapsedCount={todoCounts.all}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden bg-background">
        {prefs.view === "board" ? (
          <div
            className={cn(
              "grid min-h-0 min-w-0 flex-1 gap-4 overflow-x-auto p-4",
              prefs.focusMode
                ? "grid-cols-1 md:grid-cols-2"
                : prefs.showTodoColumn
                  ? "grid-cols-[repeat(4,minmax(18rem,1fr))]"
                  : "grid-cols-[repeat(3,minmax(18rem,1fr))]",
            )}
          >
            {/* Column 1: 待处理排队 */}
            {!prefs.focusMode && prefs.showTodoColumn ? (
              <KanbanTodoColumn
                dragActive={dragOverCol === "todo"}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol("todo");
                }}
                onDragLeave={() => setDragOverCol((cur) => (cur === "todo" ? null : cur))}
                onDrop={(e) => onDropColumn(e, "todo")}
                todoCategory={prefs.todoCategory}
                onChangeCategory={(category) => updatePrefs({ todoCategory: category })}
                totalTodoCount={todoCounts.all}
                highPriorityCount={todoCounts.high}
                visibleTodos={visibleManualTodos}
                onOpenNewTask={() => setAddingTodo(true)}
                onCollapse={() => updatePrefs({ showTodoColumn: false })}
                onDragStartTodo={onDragStartTodo}
                onDeleteTodo={handleDeleteTodo}
                onLaunchTodo={(todo) => void handleLaunchTodo(todo)}
              />
            ) : null}

            {/* Column 2: 正在处理 */}
            <section
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverCol("running");
              }}
              onDragLeave={() => setDragOverCol((cur) => (cur === "running" ? null : cur))}
              onDrop={(e) => onDropColumn(e, "running")}
              className={cn(
                "flex min-h-0 min-w-72 flex-col rounded-2xl border bg-muted/25 transition-colors",
                dragOverCol === "running" ? "border-info ring-1 ring-info" : "border-border/55",
              )}
            >
              <div className="flex shrink-0 items-center justify-between gap-2 px-3.5 pt-3 pb-2.5">
                <span className="flex items-center gap-2 text-xs font-semibold tracking-tight text-foreground">
                  <span className="size-2 animate-pulse rounded-full bg-info" />
                  {tk(lang, "正在处理", "Running")}
                  <span className="rounded-md bg-info/12 px-1.5 py-0.5 text-2xs font-medium tabular-nums text-info">
                    {runningItems.length}
                  </span>
                </span>
              </div>
              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2.5 pb-2.5">
                {runningItems.map(renderThreadCard)}
                {runningItems.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center py-12 text-xs text-muted-foreground/70">
                    {tk(lang, "暂无进行中任务", "No running threads")}
                  </div>
                ) : null}
              </div>
            </section>

            {/* Column 3: 待我确认（绿色勾新完成 / 未查看 / 待确认 / 异常中断） */}
            <section
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverCol("confirm");
              }}
              onDragLeave={() => setDragOverCol((cur) => (cur === "confirm" ? null : cur))}
              onDrop={(e) => onDropColumn(e, "confirm")}
              className={cn(
                "flex min-h-0 min-w-72 flex-col rounded-2xl border bg-muted/25 transition-colors",
                dragOverCol === "confirm"
                  ? "border-success ring-1 ring-success"
                  : "border-border/55",
              )}
            >
              <div className="flex shrink-0 items-center justify-between gap-2 px-3.5 pt-3 pb-2.5">
                <span className="flex items-center gap-2 text-xs font-semibold tracking-tight text-foreground">
                  <CircleCheckIcon className="size-3.5 text-success" />
                  {tk(lang, "待我确认", "Needs Review")}
                  <span className="rounded-md bg-success/12 px-1.5 py-0.5 text-2xs font-medium tabular-nums text-success">
                    {confirmItems.length}
                  </span>
                </span>
                {clearableConfirmItems.length > 0 ? (
                  <button
                    type="button"
                    onClick={handleMarkAllConfirmViewed}
                    aria-label={tk(
                      lang,
                      "将所有已完成（非报错/待确认）的线程一键标为已看",
                      "Mark all completed threads (excluding errors & prompts) as viewed",
                    )}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-2xs text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
                  >
                    <CheckCheckIcon className="size-3" />
                    <span>{tk(lang, "全标已看", "Mark all read")}</span>
                  </button>
                ) : null}
              </div>
              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2.5 pb-2.5">
                {confirmItems.map(renderThreadCard)}
                {confirmItems.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center py-12 text-xs text-muted-foreground/70">
                    {tk(lang, "全部已确认", "All caught up")}
                  </div>
                ) : null}
              </div>
            </section>

            {/* Column 4: 已看过 · 推进中（可轻量切换查看近 7 天已归档） */}
            {!prefs.focusMode ? (
              <section
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol("viewed");
                }}
                onDragLeave={() => setDragOverCol((cur) => (cur === "viewed" ? null : cur))}
                onDrop={(e) => onDropColumn(e, "viewed")}
                className={cn(
                  "flex min-h-0 min-w-72 flex-col rounded-2xl border bg-muted/25 transition-colors",
                  dragOverCol === "viewed"
                    ? "border-primary ring-1 ring-primary"
                    : "border-border/55",
                )}
              >
                <div className="flex shrink-0 items-center justify-between gap-2 px-3.5 pt-3 pb-2.5">
                  <div className="inline-flex items-center rounded-lg bg-background/70 p-0.5 text-2xs">
                    <button
                      type="button"
                      onClick={() => setCol4Mode("viewed")}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold transition-all",
                        col4Mode === "viewed"
                          ? "bg-card text-foreground shadow-2xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <span>{tk(lang, "已看过", "Viewed")}</span>
                      <span className="tabular-nums opacity-70">{viewedItems.length}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCol4Mode("archived")}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium transition-all",
                        col4Mode === "archived"
                          ? "bg-card text-foreground shadow-2xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <span>{tk(lang, "已归档", "Archived")}</span>
                      <span className="tabular-nums opacity-70">{archivedItems.length}</span>
                    </button>
                  </div>
                  {col4Mode === "viewed" && stale3dCandidates.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => void handleBatchSettleStale()}
                      className="rounded-md px-1.5 py-0.5 text-2xs text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
                    >
                      {tk(
                        lang,
                        `清理 >3天 (${stale3dCandidates.length})`,
                        `Archive >3d (${stale3dCandidates.length})`,
                      )}
                    </button>
                  ) : null}
                </div>
                <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2.5 pb-2.5">
                  {col4Items.map(renderThreadCard)}
                  {col4Items.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center py-12 text-xs text-muted-foreground/70">
                      <span>
                        {col4Mode === "viewed"
                          ? tk(lang, "暂无留存对话", "No viewed threads")
                          : tk(lang, "近 7 天暂无归档", "No archived threads in 7d")}
                      </span>
                    </div>
                  ) : null}
                </div>
              </section>
            ) : null}
          </div>
        ) : prefs.view === "projects" ? (
          <KanbanProjectsView
            projectSummaries={projectSummaries}
            previewKey={previewKey}
            editingThreadKey={editingThreadKey}
            onNewThread={(projectRef) => void handleNewThread(projectRef)}
            onSelectPreview={selectThreadPreview}
            onOpenFull={(target) => openThread(target.thread)}
            onStartRename={startCardRename}
            onCommitRename={commitCardRename}
            onCancelRename={cancelCardRename}
          />
        ) : (
          <KanbanListView
            items={[...runningItems, ...confirmItems, ...viewedItems].sort(comparePinnedThenRecent)}
            stale3dCandidates={stale3dCandidates}
            selectedKeys={selectedKeys}
            previewKey={previewKey}
            editingThreadKey={editingThreadKey}
            onSelectStale3d={() => setSelectedKeys(new Set(stale3dCandidates.map((t) => t.key)))}
            onBatchSettle={() => void handleBatchSelected()}
            onToggleSelectKey={(key) => {
              setSelectedKeys((prev) => {
                const next = new Set(prev);
                if (next.has(key)) next.delete(key);
                else next.add(key);
                return next;
              });
            }}
            onSelectPreview={selectThreadPreview}
            onOpenFull={(target) => openThread(target.thread)}
            onStartRename={startCardRename}
            onCommitRename={commitCardRename}
            onCancelRename={cancelCardRename}
            onSettle={handleSettle}
          />
        )}

        {addingTodo ? (
          <KanbanNewTaskModal
            projectOptions={activeProjects.map((p) => ({
              key: p.key,
              environmentId: p.project.environmentId,
              projectId: p.project.id,
              projectTitle: p.project.title,
              shortHost: shortenHost(p.hostLabel),
              label: `${p.project.title} · ${shortenHost(p.hostLabel)}`,
            }))}
            defaultProjectKey={defaultNewTaskProjectKey}
            onClose={() => setAddingTodo(false)}
            onQueueTask={handleQueueNewTask}
            onLaunchNow={(payload) => void handleLaunchNewTaskNow(payload)}
          />
        ) : previewItem ? (
          <KanbanPreviewDrawer
            key={previewItem.key}
            item={{
              key: previewItem.key,
              thread: previewItem.thread,
              projectTitle: previewItem.projectTitle,
              projectColor: previewItem.projectColor,
              workspaceRoot: previewItem.workspaceRoot,
              hostLabel: previewItem.hostLabel,
              shortHost: previewItem.shortHost,
              isWorking: previewItem.isWorking,
              isSettled: previewItem.isSettled,
              isSnoozed: previewItem.isSnoozed,
              needsInput: previewItem.needsInput,
              isError: previewItem.isError,
              openPrCount: previewItem.openPrCount,
              ageLabel: formatAge(previewItem.ageHours),
              column: previewItem.column,
            }}
            remainingConfirmCount={confirmItems.length}
            {...(previewIndex >= 0 && orderedVisibleThreads.length > 1
              ? {
                  onPrev: () => stepPreview(-1),
                  onNext: () => stepPreview(1),
                }
              : {})}
            onClose={() => setPreviewKey(null)}
            onOpenFull={() => openThread(previewItem.thread)}
            onSettle={() => handleSettle(previewItem)}
            onSettleAndNext={() => handleSettleAndNext(previewItem)}
            onMarkViewedAndNext={() => handleMarkViewedAndNext(previewItem)}
            onUnsettle={() => handleUnsettle(previewItem)}
            onTogglePin={() => handleTogglePin(previewItem)}
            onRename={(nextTitle) => handleRenameThread(previewItem, nextTitle)}
          />
        ) : null}
      </div>
    </SidebarInset>
  );
}

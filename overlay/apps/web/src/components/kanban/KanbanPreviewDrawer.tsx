/* oxlint-disable t3code/no-untranslated-copy -- personal Chinese kanban fork */
import { useAtomValue } from "@effect/atom-react";
import type { LegendListRef } from "@legendapp/list/react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import {
  buildPendingUserInputAnswers,
  setPendingUserInputCustomAnswer,
  togglePendingUserInputOptionSelection,
  type PendingUserInputDraftAnswer,
} from "@t3tools/client-runtime/state/pending-user-input";
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import {
  deriveRunlessWorkStartedAt,
  deriveThreadActivityRun,
  deriveThreadStructureRuntime,
} from "@t3tools/client-runtime/state/thread-execution";
import {
  createQuestionHistoryProjector,
  derivePendingThreadRequests,
} from "@t3tools/client-runtime/state/thread-requests";
import { shouldShowLoadEarlierControl } from "@t3tools/client-runtime/state/threads";
import { deriveThreadQueueWorkflowState } from "@t3tools/client-runtime/state/thread-workflows";
import type {
  AssetResource,
  EnvironmentId,
  ModelSelection,
  OrchestrationV2ThreadProjection,
  ProviderApprovalDecision,
  ProviderInteractionMode,
  RunId,
  RuntimeMode,
  RuntimeRequestId,
} from "@t3tools/contracts";
import * as Option from "effect/Option";
import {
  AlertTriangleIcon,
  ArrowUpIcon,
  ArrowUpRightIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  FileDiffIcon,
  ListChecksIcon,
  Loader2Icon,
  PencilIcon,
  PinIcon,
  PlayIcon,
  RotateCcwIcon,
  SendHorizontalIcon,
  ShieldCheckIcon,
  ShieldIcon,
  SquareIcon,
  XIcon,
} from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";

import { useAssetUrls } from "~/assets/assetUrls";
import { useIncrementalTimelineEntries } from "~/hooks/useIncrementalTimelineEntries";
import { useStableCallback } from "~/hooks/useStableCallback";
import { useTheme } from "~/hooks/useTheme";
import { cn, newMessageId } from "~/lib/utils";
import { selectActiveRightPanelSurface, useRightPanelStore } from "~/rightPanelStore";
import {
  deriveActiveWorkStartedAt,
  derivePendingApprovals,
  derivePendingUserInputs,
  derivePhase,
} from "~/session-logic";
import { useComposerDraftStore } from "../../composerDraftStore";
import { derivePendingUserInputProgress } from "../../pendingUserInput";
import { PLAN_IMPLEMENTATION_PROMPT_PREFIX } from "../../proposedPlan";
import { useThreadHistory } from "../../state/entities";
import { orchestrationEnvironment } from "../../state/orchestration";
import { environmentServerConfigsAtom } from "../../state/server";
import { threadEnvironment, useEnvironmentThread } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import {
  type ChatFileAttachment,
  type ChatMessage,
  DEFAULT_INTERACTION_MODE,
  DEFAULT_RUNTIME_MODE,
} from "../../types";
import { ComposerPendingUserInputPanel } from "../chat/ComposerPendingUserInputPanel";
import { ExpandedImageDialogHost, openExpandedImagePreview } from "../chat/ExpandedImageDialog";
import { MessagesTimeline, type MessagesTimelineHistoryControls } from "../chat/MessagesTimeline";
import { ThreadVisitWatermark } from "../chat/ThreadVisitWatermark";
import { ScrollToEndButton } from "../chat/TimelineOverlays";
import type { TurnItemSource } from "../chat/timelineRowContext";
import { useTimelineFollow } from "../chat/useTimelineFollow";
import { PullRequestGlyph } from "../pullRequest/pullRequestIcons";
import { Button } from "../ui/button";
import { toastManager } from "../ui/toast";
import {
  KanbanAttachButton,
  KanbanAttachmentTray,
  type KanbanStagedAttachment,
  clearModalAttachmentDraft,
  extractClipboardFiles,
  extractDropFiles,
  getModalAttachmentDraft,
  revokeKanbanAttachments,
  setModalAttachmentDraft,
  stageKanbanFiles,
  uploadKanbanAttachmentsForTurn,
} from "./kanbanAttachments";
import { tk, useKanbanLang } from "./kanbanI18n";
import { KanbanModelPicker } from "./KanbanModelPicker";
import { KanbanVoiceButton } from "./KanbanVoiceButton";

const FilePreviewPanel = lazy(() => import("../files/FilePreviewPanel"));
const DiffPanel = lazy(() => import("../DiffPanel"));
const SPLIT_WIDTH_STORAGE_KEY = "t3.kanban.split-width.v1";

function loadSplitWidthPct(): number {
  try {
    const raw = Number(localStorage.getItem(SPLIT_WIDTH_STORAGE_KEY));
    if (Number.isFinite(raw) && raw >= 35 && raw <= 68) return raw;
  } catch {
    // ignore
  }
  return 48;
}

export interface PreviewThreadItem {
  readonly key: string;
  readonly thread: EnvironmentThreadShell;
  readonly projectTitle: string;
  readonly projectColor: string;
  readonly workspaceRoot: string | null;
  readonly hostLabel: string;
  readonly shortHost: string;
  readonly isWorking: boolean;
  readonly isSettled: boolean;
  readonly isSnoozed: boolean;
  readonly needsInput: boolean;
  readonly isError: boolean;
  readonly openPrCount: number;
  readonly ageLabel: string;
  readonly column: "running" | "confirm" | "viewed" | "archived";
}

interface KanbanPreviewDrawerProps {
  readonly item: PreviewThreadItem;
  readonly remainingConfirmCount?: number;
  readonly onPrev?: () => void;
  readonly onNext?: () => void;
  readonly onClose: () => void;
  readonly onOpenFull: () => void;
  readonly onSettle: () => void;
  readonly onSettleAndNext?: () => void;
  readonly onMarkViewedAndNext?: () => void;
  readonly onUnsettle: () => void;
  readonly onTogglePin: () => void;
  readonly onRename: (nextTitle: string) => Promise<boolean>;
}

const NO_TURN_DIFFS: ReadonlyArray<never> = [];
const NO_PENDING_APPROVALS: ReturnType<typeof derivePendingApprovals> = [];
const ignore = () => {};

function KanbanNativeTimeline({
  itemKey,
  environmentId,
  workspaceRoot,
  projection,
  turnItemSource,
  optimisticMessages,
  scrollTrigger,
  historyControls,
  respondingRequestIds,
  onRespondToApproval,
  onFileOpen,
}: {
  readonly itemKey: string;
  readonly environmentId: EnvironmentId;
  readonly workspaceRoot: string | null;
  readonly projection: OrchestrationV2ThreadProjection;
  readonly turnItemSource: TurnItemSource;
  readonly optimisticMessages: readonly ChatMessage[];
  readonly scrollTrigger: number;
  readonly historyControls: MessagesTimelineHistoryControls | undefined;
  readonly respondingRequestIds: readonly RuntimeRequestId[];
  readonly onRespondToApproval: (
    requestId: RuntimeRequestId,
    decision: ProviderApprovalDecision,
    feedback?: string,
  ) => Promise<unknown>;
  readonly onFileOpen: (file: ChatFileAttachment) => void;
}) {
  const listRef = useRef<LegendListRef | null>(null);
  const { resolvedTheme } = useTheme();
  const [projectQuestionHistory] = useState(() => createQuestionHistoryProjector());
  const items = projectQuestionHistory(projection);

  const acknowledgedUserMessageIds = new Set<string>();
  for (const row of items) {
    if (row.item.type === "user_message" && row.item.messageId) {
      acknowledgedUserMessageIds.add(row.item.messageId);
    }
  }
  for (const message of projection.messages) {
    if (message.role === "user") acknowledgedUserMessageIds.add(message.id);
  }
  const visibleOptimisticMessages = optimisticMessages.filter(
    (msg) => !acknowledgedUserMessageIds.has(msg.id),
  );

  const pendingRequests = derivePendingThreadRequests(projection);
  const pendingApprovals =
    pendingRequests.approvals.length === 0
      ? NO_PENDING_APPROVALS
      : derivePendingApprovals(pendingRequests.approvals);

  const imageResources: Array<Extract<AssetResource, { _tag: "attachment" }>> = [];
  for (const row of items) {
    if (row.item.type !== "user_message") continue;
    for (const att of row.item.attachments) {
      if (att.type !== "image") continue;
      imageResources.push({
        _tag: "attachment",
        attachmentId: att.id,
        fileName: att.name,
        mimeType: att.mimeType,
        disposition: "inline",
      });
    }
  }
  const resolvedImageUrls = useAssetUrls(environmentId, imageResources);
  const attachmentUrlById = new Map<string, string>();
  for (let i = 0; i < imageResources.length; i += 1) {
    const url = resolvedImageUrls[i];
    const resource = imageResources[i];
    if (url && resource) {
      attachmentUrlById.set(resource.attachmentId, url);
    }
  }

  const entries = useIncrementalTimelineEntries(itemKey, {
    visibleTurnItems: items,
    optimisticMessages: visibleOptimisticMessages,
    attachmentUrlById,
    attempts: projection.attempts,
    nodes: projection.nodes,
    plans: projection.plans,
  });

  const activityRun = deriveThreadActivityRun(projection);
  const runtime = deriveThreadStructureRuntime(projection);
  const runlessWorkStartedAt = deriveRunlessWorkStartedAt(projection);
  const isWorking = derivePhase(runtime) === "running" || runlessWorkStartedAt !== null;
  const workStartedAt =
    deriveActiveWorkStartedAt(activityRun, runtime, null) ?? runlessWorkStartedAt;
  const runningRunId = runtime?.activeRunId ?? null;

  const follow = useTimelineFollow({
    legendListRef: listRef,
    composerTimelineInset: 0,
    routeThreadKey: itemKey,
    activeThreadKey: itemKey,
    isServerThread: true,
    serverProjection: projection,
    threadStatus: "live",
    activeActivityRun: activityRun,
    activeRunningTurnId: runningRunId,
    timelineEntries: entries,
    timelineAnchorMessageId: null,
    setTimelineAnchor: ignore,
  });

  const scrollToEndStable = useStableCallback(follow.scrollToEnd);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- scrolls timeline to bottom whenever user fires a new message
  useEffect(() => {
    if (scrollTrigger > 0) {
      scrollToEndStable(true);
    }
  }, [scrollTrigger, scrollToEndStable]);

  return (
    <div className="relative min-h-0 flex-1">
      <MessagesTimeline
        listRef={listRef}
        timelineEntries={entries}
        isWorking={isWorking}
        activeTurnStartedAt={workStartedAt}
        latestRun={activityRun}
        runningRunId={runningRunId}
        turnDiffSummaries={NO_TURN_DIFFS}
        runs={projection.runs}
        routeThreadKey={itemKey}
        onOpenThread={ignore}
        supportsConversationRollback={false}
        onRevertToTurnCount={ignore}
        isRevertingCheckpoint={false}
        onImageExpand={(preview) => openExpandedImagePreview(itemKey, preview)}
        onFileOpen={onFileOpen}
        onFileDownload={onFileOpen}
        turnItemSource={turnItemSource}
        historyControls={historyControls}
        pendingApprovals={pendingApprovals}
        respondingRequestIds={respondingRequestIds}
        onRespondToApproval={onRespondToApproval}
        activeThreadEnvironmentId={environmentId}
        markdownCwd={workspaceRoot ?? undefined}
        resolvedTheme={resolvedTheme}
        timestampFormat="locale"
        workspaceRoot={workspaceRoot ?? undefined}
        anchorMessageId={null}
        onAnchorReady={ignore}
        onAnchorSizeChanged={ignore}
        contentInsetEndAdjustment={0}
        emptyPlaceholderInset={0}
        liveFollowEnabled={follow.timelineLiveFollowEnabled}
        onIsAtEndChange={follow.onIsAtEndChangeStable}
        onViewportAttach={follow.attachTimelineViewport}
        onFooterGrow={follow.onTimelineFooterGrowStable}
        footer={null}
      />
      {follow.showScrollToBottom ? (
        <ScrollToEndButton
          summary={null}
          bottom={4}
          onScrollToEnd={() => follow.scrollToEnd(true)}
        />
      ) : null}
      <ExpandedImageDialogHost threadKey={itemKey} />
    </div>
  );
}

export function KanbanPreviewDrawer({
  item,
  remainingConfirmCount = 0,
  onPrev,
  onNext,
  onClose,
  onOpenFull,
  onSettle,
  onSettleAndNext,
  onMarkViewedAndNext,
  onUnsettle,
  onTogglePin,
  onRename,
}: KanbanPreviewDrawerProps) {
  const lang = useKanbanLang();
  const { environmentId, id: threadId } = item.thread;
  const threadRef = scopeThreadRef(environmentId, threadId);
  const serverConfigs = useAtomValue(environmentServerConfigsAtom);
  const serverConfig = serverConfigs.get(environmentId);
  const threadState = useEnvironmentThread(environmentId, threadId);
  const serverThreadHistory = useThreadHistory(threadRef);
  const startThreadTurn = useOrchestrationCommand(threadEnvironment.startTurn);
  const interruptThreadTurn = useOrchestrationCommand(threadEnvironment.interruptTurn);
  const cancelQueuedRun = useOrchestrationCommand(threadEnvironment.cancelQueuedRun);
  const promoteQueuedRun = useOrchestrationCommand(threadEnvironment.promoteQueuedRun);
  const resumeThreadQueue = useOrchestrationCommand(threadEnvironment.resumeThreadQueue);
  const setThreadInteractionMode = useOrchestrationCommand(threadEnvironment.setInteractionMode, {
    reportFailure: false,
  });
  const setThreadRuntimeMode = useOrchestrationCommand(threadEnvironment.setRuntimeMode, {
    reportFailure: false,
  });
  const respondToThreadApproval = useOrchestrationCommand(threadEnvironment.respondToApproval, {
    reportFailure: false,
  });
  const respondToThreadUserInput = useOrchestrationCommand(threadEnvironment.respondToUserInput, {
    reportFailure: false,
  });
  const dismissThreadUserInput = useAtomCommand(threadEnvironment.dismissUserInput, {
    reportFailure: false,
  });
  const loadEarlierThreadHistory = useAtomCommand(threadEnvironment.loadEarlierHistory, {
    reportFailure: false,
  });

  const activeRightSurface = useRightPanelStore((state) =>
    selectActiveRightPanelSurface(state.byThreadKey, threadRef),
  );
  const rightPanelRevision = useRightPanelStore(
    (state) => state.userActionRevisionByThreadKey[item.key] ?? 0,
  );
  const [dismissedPanelRev, setDismissedPanelRev] = useState(
    () => useRightPanelStore.getState().userActionRevisionByThreadKey[item.key] ?? 0,
  );
  const [showDiffSplitPane, setShowDiffSplitPane] = useState(false);
  const [splitWidthPct, setSplitWidthPct] = useState<number>(loadSplitWidthPct);
  const splitBodyRef = useRef<HTMLDivElement | null>(null);
  const activeFileSurface =
    activeRightSurface && activeRightSurface.kind === "file" ? activeRightSurface : null;
  const showFileSplitPane = activeFileSurface !== null && rightPanelRevision > dismissedPanelRev;
  const showAnySplitPane = showFileSplitPane || showDiffSplitPane;

  const [replyText, setReplyTextState] = useState(
    () => useComposerDraftStore.getState().getComposerDraft(threadRef)?.prompt ?? "",
  );
  const setReplyText = (next: string | ((prev: string) => string)) => {
    setReplyTextState((prev) => {
      const resolved = typeof next === "function" ? next(prev) : next;
      useComposerDraftStore.getState().setPrompt(threadRef, resolved);
      return resolved;
    });
  };
  const [replyAttachments, setReplyAttachments] = useState<readonly KanbanStagedAttachment[]>(() =>
    getModalAttachmentDraft(item.key),
  );
  const [selectedModel, setSelectedModel] = useState<ModelSelection | null>(
    () => item.thread.modelSelection ?? null,
  );
  const [interactionMode, setInteractionMode] = useState<ProviderInteractionMode>(
    () => item.thread.interactionMode ?? DEFAULT_INTERACTION_MODE,
  );
  const [runtimeMode, setRuntimeMode] = useState<RuntimeMode>(
    () => item.thread.runtimeMode ?? DEFAULT_RUNTIME_MODE,
  );
  const [dragOverReply, setDragOverReply] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [implementingPlan, setImplementingPlan] = useState(false);
  const [optimisticMessages, setOptimisticMessages] = useState<readonly ChatMessage[]>([]);
  const [localSentPrompts, setLocalSentPrompts] = useState<readonly string[]>([]);
  const [historyCursor, setHistoryCursor] = useState<number | null>(null);
  const [scrollTrigger, setScrollTrigger] = useState(0);
  const [respondingRequestIds, setRespondingRequestIds] = useState<readonly RuntimeRequestId[]>([]);
  const [respondingUserInputIds, setRespondingUserInputIds] = useState<RuntimeRequestId[]>([]);
  const [userInputAnswersByReq, setUserInputAnswersByReq] = useState<
    Record<string, Record<string, PendingUserInputDraftAnswer>>
  >({});
  const [userInputIndexByReq, setUserInputIndexByReq] = useState<Record<string, number>>({});
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const renameHandledRef = useRef(false);
  const attachmentsRef = useRef<readonly KanbanStagedAttachment[]>(
    getModalAttachmentDraft(item.key),
  );
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [turnItemSource] = useState<TurnItemSource>(() => ({
    detail: (input) => orchestrationEnvironment.turnItem({ environmentId, input }),
  }));

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- listens for Escape, Alt+Arrow, Cmd+Shift+A, and Cmd+Shift+D modal shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditingTitle || event.defaultPrevented) return;
      if (document.querySelector("[data-model-picker-content], [data-model-picker-option-menu]")) {
        return;
      }
      if (event.key === "Escape") {
        if (showFileSplitPane) {
          setDismissedPanelRev(rightPanelRevision);
        } else if (showDiffSplitPane) {
          setShowDiffSplitPane(false);
        } else {
          onClose();
        }
      } else if (event.altKey && event.key === "ArrowLeft" && onPrev) {
        event.preventDefault();
        onPrev();
      } else if (event.altKey && event.key === "ArrowRight" && onNext) {
        event.preventDefault();
        onNext();
      } else if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === "a" &&
        item.column !== "archived"
      ) {
        event.preventDefault();
        (onSettleAndNext ?? onSettle)();
      } else if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === "d" &&
        onMarkViewedAndNext
      ) {
        event.preventDefault();
        onMarkViewedAndNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isEditingTitle,
    showFileSplitPane,
    showDiffSplitPane,
    rightPanelRevision,
    item.column,
    onClose,
    onPrev,
    onNext,
    onSettle,
    onSettleAndNext,
    onMarkViewedAndNext,
  ]);

  const startTitleEdit = () => {
    renameHandledRef.current = false;
    setIsEditingTitle(true);
  };

  const cancelTitleEdit = () => {
    renameHandledRef.current = true;
    setIsEditingTitle(false);
  };

  const commitTitleEdit = (rawTitle: string) => {
    if (renameHandledRef.current) return;
    renameHandledRef.current = true;
    setIsEditingTitle(false);
    void onRename(rawTitle);
  };

  const addReplyFiles = async (rawFiles: readonly File[]) => {
    if (rawFiles.length === 0) return;
    const { added, warnings } = await stageKanbanFiles(rawFiles, attachmentsRef.current.length);
    for (const warning of warnings) {
      toastManager.add({ type: "error", title: warning });
    }
    if (added.length > 0) {
      setReplyAttachments((prev) => {
        const next = [...prev, ...added];
        attachmentsRef.current = next;
        setModalAttachmentDraft(item.key, next);
        return next;
      });
    }
  };

  const removeReplyAttachment = (id: string) => {
    setReplyAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target) revokeKanbanAttachments([target]);
      const next = prev.filter((a) => a.id !== id);
      attachmentsRef.current = next;
      setModalAttachmentDraft(item.key, next);
      return next;
    });
  };

  const projection = Option.getOrUndefined(threadState.data);
  const loadError = Option.getOrUndefined(threadState.error);
  const isLoading =
    !projection && (threadState.status === "synchronizing" || threadState.status === "empty");
  const queueWorkflow = projection ? deriveThreadQueueWorkflowState(projection) : null;
  const queuedRuns = queueWorkflow?.queuedRuns ?? [];
  const activeRunId = queueWorkflow?.activeRun?.id ?? null;

  const threadHistoryControls = (() => {
    const historyGaps = serverThreadHistory.gaps ?? [];
    if (!shouldShowLoadEarlierControl(serverThreadHistory) && historyGaps.length === 0) {
      return undefined;
    }
    return {
      hasMoreHistory: serverThreadHistory.hasMoreHistory,
      loading: serverThreadHistory.loading,
      error: serverThreadHistory.error,
      gaps: historyGaps,
      onLoadEarlier: (throughEntryId, runId) => {
        void loadEarlierThreadHistory({
          environmentId,
          input: {
            threadId,
            ...(throughEntryId === undefined ? {} : { throughEntryId, detach: true }),
            ...(runId === undefined ? {} : { runId }),
          },
        });
      },
      onLoadGap: (gapSeamItemId) =>
        loadEarlierThreadHistory({
          environmentId,
          input: { threadId, gapSeamItemId },
        }),
    };
  })() as MessagesTimelineHistoryControls | undefined;

  const handleRespondToApproval = async (
    requestId: RuntimeRequestId,
    decision: ProviderApprovalDecision,
    feedback?: string,
  ) => {
    setRespondingRequestIds((existing) =>
      existing.includes(requestId) ? existing : [...existing, requestId],
    );
    try {
      const result = await respondToThreadApproval({
        environmentId,
        input: {
          threadId,
          requestId,
          decision,
          ...(feedback === undefined ? {} : { feedback }),
        },
      });
      if (result._tag === "Failure") {
        const err = squashAtomCommandFailure(result);
        toastManager.add({
          type: "error",
          title: "Approval failed",
          description: err instanceof Error ? err.message : "Please try again later",
        });
      }
    } finally {
      setRespondingRequestIds((existing) => existing.filter((id) => id !== requestId));
    }
  };

  const handleSendReply = async (mode: "auto" | "queue" = "auto") => {
    const text = replyText.trim();
    const staged = replyAttachments;
    if (!text && staged.length === 0) return;

    const messageId = newMessageId();
    const effectiveText = text || "Please look at the attached images or files.";
    const nowIso = new Date().toISOString();

    setReplyText("");
    setHistoryCursor(null);
    if (text) {
      setLocalSentPrompts((prev) => (prev[prev.length - 1] === text ? prev : [...prev, text]));
    }
    attachmentsRef.current = [];
    setReplyAttachments([]);
    clearModalAttachmentDraft(item.key);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.focus();
    }

    if (mode === "auto") {
      setOptimisticMessages((prev) => [
        ...prev,
        {
          id: messageId,
          role: "user",
          text: effectiveText,
          runId: null,
          streaming: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ]);
      setScrollTrigger((n) => n + 1);
    }

    if (staged.length > 0) {
      setUploadingCount((c) => c + 1);
    }

    try {
      const uploadedAttachments = await uploadKanbanAttachmentsForTurn(environmentId, staged);
      const result = await startThreadTurn({
        environmentId,
        input: {
          threadId,
          message: {
            messageId,
            role: "user",
            text: effectiveText,
            attachments: uploadedAttachments,
          },
          ...(selectedModel ? { modelSelection: selectedModel } : {}),
          runtimeMode,
          interactionMode,
          dispatchMode: mode,
        },
      });
      if (result._tag === "Failure") {
        setOptimisticMessages((prev) => prev.filter((m) => m.id !== messageId));
        setReplyText((curr) => (curr ? curr : text));
        if (staged.length > 0) {
          setReplyAttachments((curr) => {
            const next = [...staged, ...curr];
            attachmentsRef.current = next;
            setModalAttachmentDraft(item.key, next);
            return next;
          });
        }
        const err = squashAtomCommandFailure(result);
        toastManager.add({
          type: "error",
          title: "Send failed",
          description: err instanceof Error ? err.message : "Please try again later",
        });
      } else {
        for (const att of staged) {
          if (att.type === "image" && att.previewUrl.startsWith("blob:")) {
            URL.revokeObjectURL(att.previewUrl);
          }
        }
      }
    } catch (err) {
      setOptimisticMessages((prev) => prev.filter((m) => m.id !== messageId));
      setReplyText((curr) => (curr ? curr : text));
      if (staged.length > 0) {
        setReplyAttachments((curr) => {
          const next = [...staged, ...curr];
          attachmentsRef.current = next;
          return next;
        });
      }
      toastManager.add({
        type: "error",
        title: "Attachment upload or send failed",
        description: err instanceof Error ? err.message : "Please try again later",
      });
    } finally {
      if (staged.length > 0) {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }
  };

  const handlePromoteQueued = async (runId: RunId) => {
    if (queueWorkflow?.canSendNow) {
      await resumeThreadQueue({ environmentId, input: { threadId, runId } });
    } else if (queueWorkflow?.canPromoteToSteer && activeRunId) {
      await promoteQueuedRun({
        environmentId,
        input: { threadId, queuedRunId: runId, targetRunId: activeRunId },
      });
    }
  };

  const handleCancelQueued = async (runId: RunId) => {
    await cancelQueuedRun({ environmentId, input: { threadId, runId } });
  };

  const handleStopRun = async () => {
    await interruptThreadTurn({ environmentId, input: { threadId } });
  };

  const handleToggleRuntimeMode = async () => {
    const nextMode: RuntimeMode =
      runtimeMode === "approval-required" ? "full-access" : "approval-required";
    setRuntimeMode(nextMode);
    await setThreadRuntimeMode({
      environmentId,
      input: {
        threadId,
        runtimeMode: nextMode,
        createdAt: new Date().toISOString(),
      },
    });
  };

  const latestCheckpointFileCount = (() => {
    const checkpoints = projection?.checkpoints;
    if (!checkpoints || checkpoints.length === 0) return 0;
    const latest = checkpoints[checkpoints.length - 1];
    return latest?.files.length ?? 0;
  })();

  const userPromptHistory = (() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const msg of projection?.messages ?? []) {
      if (msg.role !== "user") continue;
      const trimmed = msg.text.trim();
      if (!trimmed || trimmed.startsWith(PLAN_IMPLEMENTATION_PROMPT_PREFIX)) continue;
      if (!seen.has(trimmed)) {
        seen.add(trimmed);
        list.push(trimmed);
      }
    }
    for (const sent of localSentPrompts) {
      if (!seen.has(sent)) {
        seen.add(sent);
        list.push(sent);
      }
    }
    return list;
  })();

  const startSplitResize = (startEvent: React.PointerEvent<HTMLDivElement>) => {
    const container = splitBodyRef.current;
    if (!container) return;
    startEvent.preventDefault();
    const rect = container.getBoundingClientRect();
    const onMove = (moveEvent: PointerEvent) => {
      if (rect.width <= 0) return;
      const rightPx = rect.right - moveEvent.clientX;
      const nextPct = Math.round(Math.min(68, Math.max(35, (rightPx / rect.width) * 100)));
      setSplitWidthPct(nextPct);
      try {
        localStorage.setItem(SPLIT_WIDTH_STORAGE_KEY, String(nextPct));
      } catch {
        // ignore
      }
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleToggleInteractionMode = async () => {
    const nextMode: ProviderInteractionMode = interactionMode === "plan" ? "default" : "plan";
    setInteractionMode(nextMode);
    await setThreadInteractionMode({
      environmentId,
      input: {
        threadId,
        interactionMode: nextMode,
        createdAt: new Date().toISOString(),
      },
    });
  };

  const pendingRequests = projection ? derivePendingThreadRequests(projection) : null;
  const pendingUserInputs =
    pendingRequests && pendingRequests.userInputs.length > 0
      ? derivePendingUserInputs(pendingRequests.userInputs)
      : [];
  const activeUserInput = pendingUserInputs[0] ?? null;
  const activeUserInputAnswers = activeUserInput
    ? (userInputAnswersByReq[activeUserInput.requestId] ?? {})
    : {};
  const activeUserInputIndex = activeUserInput
    ? (userInputIndexByReq[activeUserInput.requestId] ?? 0)
    : 0;
  const activeUserInputProgress = activeUserInput
    ? derivePendingUserInputProgress(
        activeUserInput.questions,
        activeUserInputAnswers,
        activeUserInputIndex,
      )
    : null;

  const submitPendingUserInput = async (
    requestId: RuntimeRequestId,
    answersMap: Record<string, PendingUserInputDraftAnswer>,
  ) => {
    if (!activeUserInput || activeUserInput.requestId !== requestId) return;
    const built = buildPendingUserInputAnswers(activeUserInput.questions, answersMap);
    if (!built) {
      toastManager.add({ type: "error", title: "Pick an option or type an answer first" });
      return;
    }
    setRespondingUserInputIds((prev) => (prev.includes(requestId) ? prev : [...prev, requestId]));
    try {
      const result = await respondToThreadUserInput({
        environmentId,
        input: {
          threadId,
          requestId,
          answers: built,
        },
      });
      if (result._tag === "Failure") {
        const err = squashAtomCommandFailure(result);
        toastManager.add({
          type: "error",
          title: "Could not submit answer",
          description: err instanceof Error ? err.message : "Please try again later",
        });
      }
    } finally {
      setRespondingUserInputIds((prev) => prev.filter((id) => id !== requestId));
    }
  };

  const handleToggleUserInputOption = (questionId: string, optionValue: string): boolean => {
    if (!activeUserInput) return false;
    const question = activeUserInput.questions.find((q) => q.id === questionId);
    if (!question) return false;
    const reqId = activeUserInput.requestId;
    const currAnswers = userInputAnswersByReq[reqId] ?? {};
    const nextAnswer = togglePendingUserInputOptionSelection(
      question,
      currAnswers[questionId],
      optionValue,
    );
    const nextMap = { ...currAnswers, [questionId]: nextAnswer };
    setUserInputAnswersByReq((prev) => ({ ...prev, [reqId]: nextMap }));
    return true;
  };

  const handleAdvanceUserInput = () => {
    if (!activeUserInput || !activeUserInputProgress) return;
    const reqId = activeUserInput.requestId;
    const currAnswers = userInputAnswersByReq[reqId] ?? {};
    const activeQuestion = activeUserInputProgress.activeQuestion;
    let effectiveAnswers = currAnswers;
    if (
      activeQuestion &&
      replyText.trim().length > 0 &&
      activeQuestion.allowCustomAnswer !== false
    ) {
      effectiveAnswers = {
        ...currAnswers,
        [activeQuestion.id]: setPendingUserInputCustomAnswer(
          activeQuestion,
          currAnswers[activeQuestion.id],
          replyText.trim(),
        ),
      };
      setUserInputAnswersByReq((prev) => ({ ...prev, [reqId]: effectiveAnswers }));
      setReplyText("");
    }
    if (!activeUserInputProgress.isLastQuestion) {
      setUserInputIndexByReq((prev) => ({
        ...prev,
        [reqId]: Math.min(activeUserInput.questions.length - 1, activeUserInputIndex + 1),
      }));
      return;
    }
    void submitPendingUserInput(reqId, effectiveAnswers);
  };

  const handleDismissUserInput = (requestId: RuntimeRequestId) => {
    setRespondingUserInputIds((prev) => (prev.includes(requestId) ? prev : [...prev, requestId]));
    void dismissThreadUserInput({ environmentId, input: { threadId, requestId } }).finally(() => {
      setRespondingUserInputIds((prev) => prev.filter((id) => id !== requestId));
    });
  };

  const latestProposedPlan =
    projection &&
    !item.isWorking &&
    item.thread.hasActionableProposedPlan &&
    pendingUserInputs.length === 0
      ? ([...projection.plans].reverse().find((plan) => plan.kind === "proposed_plan") ?? null)
      : null;

  const handleImplementProposedPlan = async () => {
    if (!latestProposedPlan || latestProposedPlan.kind !== "proposed_plan" || implementingPlan)
      return;
    setImplementingPlan(true);
    try {
      setInteractionMode("default");
      await setThreadInteractionMode({
        environmentId,
        input: {
          threadId,
          interactionMode: "default",
          createdAt: new Date().toISOString(),
        },
      });
      const result = await startThreadTurn({
        environmentId,
        input: {
          threadId,
          message: {
            messageId: newMessageId(),
            role: "user",
            text: `${PLAN_IMPLEMENTATION_PROMPT_PREFIX}${latestProposedPlan.markdown}`,
            attachments: [],
          },
          ...(selectedModel ? { modelSelection: selectedModel } : {}),
          runtimeMode: item.thread.runtimeMode ?? DEFAULT_RUNTIME_MODE,
          interactionMode: "default",
          dispatchMode: "auto",
        },
      });
      if (result._tag === "Failure") {
        const err = squashAtomCommandFailure(result);
        toastManager.add({
          type: "error",
          title: "Could not run the plan",
          description: err instanceof Error ? err.message : "Please try again later",
        });
      } else {
        setScrollTrigger((n) => n + 1);
      }
    } finally {
      setImplementingPlan(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.thread.title || "Thread preview"}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 p-3 backdrop-blur-md sm:p-6"
    >
      <ThreadVisitWatermark threadRef={threadRef} />
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "flex h-[90dvh] w-full flex-col overflow-hidden rounded-2xl border border-border/65 bg-card shadow-2xl ring-1 ring-border/25 transition-[max-width] duration-200",
          showAnySplitPane ? "max-w-[94vw]" : "max-w-5xl",
        )}
      >
        {/* Minimal Single-Row Header */}
        <div className="flex shrink-0 flex-col gap-2 border-b border-border/50 bg-card/95 px-5 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span
                className={cn("size-2 shrink-0 rounded-full", item.isWorking && "animate-pulse")}
                style={{ backgroundColor: item.projectColor }}
              />
              {isEditingTitle ? (
                <input
                  autoFocus
                  dir="auto"
                  aria-label="Edit thread name"
                  defaultValue={item.thread.title}
                  onFocus={(e) => e.currentTarget.select()}
                  onBlur={(e) => commitTitleEdit(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      commitTitleEdit(e.currentTarget.value);
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      e.stopPropagation();
                      cancelTitleEdit();
                    }
                  }}
                  className="min-w-0 flex-1 rounded-md border border-primary/55 bg-background px-2 py-0.5 text-sm font-semibold tracking-tight text-foreground outline-none ring-1 ring-inset ring-primary/25"
                />
              ) : (
                <div className="group/modal-title flex min-w-0 items-center gap-1.5">
                  <h2
                    onDoubleClick={startTitleEdit}
                    className="min-w-0 cursor-text select-text truncate text-sm font-semibold tracking-tight text-foreground"
                  >
                    {item.thread.title || "(untitled)"}
                  </h2>
                  <button
                    type="button"
                    aria-label="Rename thread"
                    onClick={startTitleEdit}
                    className="inline-flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground/50 opacity-0 transition-opacity hover:bg-muted hover:text-foreground group-hover/modal-title:opacity-100 focus-visible:opacity-100"
                  >
                    <PencilIcon className="size-3" />
                  </button>
                </div>
              )}
              <span className="hidden shrink-0 rounded-md bg-muted/55 px-1.5 py-0.5 text-2xs font-medium text-muted-foreground sm:inline-block">
                {item.projectTitle}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {remainingConfirmCount > 0 ? (
                <span className="mr-1 hidden rounded-md bg-success/12 px-1.5 py-0.5 text-2xs font-medium tabular-nums text-success md:inline-block">
                  {tk(
                    lang,
                    `待确认 ${remainingConfirmCount}`,
                    `${remainingConfirmCount} to review`,
                  )}
                </span>
              ) : null}
              {item.workspaceRoot ? (
                <Button
                  size="xs"
                  variant={showDiffSplitPane && !showFileSplitPane ? "secondary" : "ghost"}
                  aria-label={tk(lang, "查看代码改动 Diff", "Toggle Git Diff pane")}
                  onClick={() => {
                    if (showFileSplitPane) setDismissedPanelRev(rightPanelRevision);
                    setShowDiffSplitPane((v) => !v);
                  }}
                >
                  <FileDiffIcon className="size-3.5" />
                  {latestCheckpointFileCount > 0 ? `Diff (${latestCheckpointFileCount})` : "Diff"}
                </Button>
              ) : null}
              {item.column === "confirm" && onMarkViewedAndNext ? (
                <Button
                  size="xs"
                  variant="ghost"
                  aria-label={tk(
                    lang,
                    "标为已看并跳下一条 (⌘⇧D)",
                    "Mark viewed & next (Cmd+Shift+D)",
                  )}
                  onClick={onMarkViewedAndNext}
                >
                  <EyeIcon className="size-3.5" />
                  {tk(lang, "已看下一条", "Viewed")}
                </Button>
              ) : null}
              {item.column !== "archived" ? (
                <Button
                  size="xs"
                  variant="ghost"
                  aria-label={tk(lang, "验收归档 (⌘⇧A)", "Archive (Cmd+Shift+A)")}
                  onClick={onSettle}
                >
                  <CheckIcon className="size-3.5" />
                  {tk(lang, "归档", "Archive")}
                </Button>
              ) : (
                <Button size="xs" variant="ghost" onClick={onUnsettle}>
                  <RotateCcwIcon className="size-3.5" />
                  {tk(lang, "恢复", "Restore")}
                </Button>
              )}
              <Button
                size="icon-xs"
                variant={item.thread.pinnedAt ? "secondary" : "ghost"}
                aria-label={
                  item.thread.pinnedAt ? tk(lang, "取消置顶", "Unpin") : tk(lang, "置顶", "Pin")
                }
                onClick={onTogglePin}
              >
                <PinIcon className="size-3.5" />
              </Button>
              <Button size="xs" variant="outline" onClick={onOpenFull}>
                <ArrowUpRightIcon className="size-3.5" />
                {tk(lang, "进主窗口", "Full view")}
              </Button>
              <span className="mx-1 h-4 w-px bg-border/60" />
              {onPrev ? (
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={tk(lang, "上一条 (Alt+←)", "Previous (Alt+←)")}
                  onClick={onPrev}
                >
                  <ChevronLeftIcon className="size-4" />
                </Button>
              ) : null}
              {onNext ? (
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={tk(lang, "下一条 (Alt+→)", "Next (Alt+→)")}
                  onClick={onNext}
                >
                  <ChevronRightIcon className="size-4" />
                </Button>
              ) : null}
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={tk(lang, "关闭浮层 (Esc)", "Close modal (Esc)")}
                onClick={onClose}
              >
                <XIcon className="size-4" />
              </Button>
            </div>
          </div>

          {item.thread.goal?.objective ||
          item.needsInput ||
          item.isError ||
          item.thread.pullRequests.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 text-2xs">
              {item.needsInput ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-warning/12 px-2 py-0.5 font-medium text-warning">
                  <AlertTriangleIcon className="size-3" />
                  {"Waiting for approval"}
                </span>
              ) : null}
              {item.isError ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-destructive/12 px-2 py-0.5 font-medium text-destructive">
                  <AlertTriangleIcon className="size-3" />
                  {item.thread.runtime?.lastError || "Last run stopped with an error"}
                </span>
              ) : null}
              {item.thread.goal?.objective ? (
                <span className="rounded-md bg-muted/55 px-2 py-0.5 text-muted-foreground">
                  {`Goal: ${item.thread.goal.objective}`}
                </span>
              ) : null}
              {item.thread.pullRequests.map((pr) => (
                <span
                  key={`${pr.repository}:${pr.number}`}
                  className="inline-flex items-center gap-1 rounded-md bg-muted/55 px-2 py-0.5 text-foreground"
                >
                  <PullRequestGlyph.pullRequest className="size-3 text-warning" />
                  <span className="font-mono">{`#${pr.number}`}</span>
                  <span className="max-w-52 truncate">{pr.snapshot?.title ?? pr.repository}</span>
                  {pr.snapshot?.state ? (
                    <span className="text-muted-foreground">{`(${pr.snapshot.state})`}</span>
                  ) : null}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        {/* Main Body: Native Timeline + Resizable Split File/PPT/Diff Pane */}
        <div ref={splitBodyRef} className="flex min-h-0 flex-1 overflow-hidden">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {/* Native T3 Chat Timeline */}
            <div
              data-chat-canvas
              className="flex min-h-0 flex-1 flex-col bg-background [--chat-lane-inset-end:0px] [--chat-lane-inset-start:0px] [--chat-timeline-gutter:0px]"
            >
              {loadError ? (
                <div className="mx-5 mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
                  {`Could not load thread: ${loadError}`}
                </div>
              ) : null}

              {isLoading ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Loader2Icon className="size-5 animate-spin text-primary" />
                  <span>{`Loading thread from ${item.shortHost}…`}</span>
                </div>
              ) : projection ? (
                <KanbanNativeTimeline
                  itemKey={item.key}
                  environmentId={environmentId}
                  workspaceRoot={item.workspaceRoot}
                  projection={projection}
                  turnItemSource={turnItemSource}
                  optimisticMessages={optimisticMessages}
                  scrollTrigger={scrollTrigger}
                  historyControls={threadHistoryControls}
                  respondingRequestIds={respondingRequestIds}
                  onRespondToApproval={handleRespondToApproval}
                  onFileOpen={(attachment) => {
                    useRightPanelStore.getState().openAttachment(threadRef, attachment);
                  }}
                />
              ) : (
                <div className="flex flex-1 items-center justify-center text-xs text-muted-foreground/75">
                  <span>{"No messages yet"}</span>
                </div>
              )}
            </div>

            {/* Unified Native-Style Reply Composer */}
            <div
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes("Files")) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
                setDragOverReply(true);
              }}
              onDragLeave={(e) => {
                if (e.relatedTarget && e.currentTarget.contains(e.relatedTarget as Node)) return;
                setDragOverReply(false);
              }}
              onDrop={(e) => {
                const files = extractDropFiles(e.dataTransfer);
                if (files.length === 0) return;
                e.preventDefault();
                e.stopPropagation();
                setDragOverReply(false);
                void addReplyFiles(files);
              }}
              className="shrink-0 border-t border-border/55 bg-card px-6 py-3.5"
            >
              {activeUserInput ? (
                <div className="mb-2.5 flex flex-col gap-2">
                  <ComposerPendingUserInputPanel
                    pendingUserInputs={pendingUserInputs}
                    cwd={item.workspaceRoot ?? undefined}
                    threadRef={threadRef}
                    respondingRequestIds={respondingUserInputIds}
                    answers={activeUserInputAnswers}
                    questionIndex={activeUserInputIndex}
                    onToggleOption={handleToggleUserInputOption}
                    onAdvance={handleAdvanceUserInput}
                    onDismiss={handleDismissUserInput}
                  />
                  {activeUserInputProgress &&
                  (activeUserInput.questions.length > 1 ||
                    activeUserInputProgress.activeQuestion?.multiSelect) ? (
                    <div className="flex items-center justify-between px-1 text-2xs text-muted-foreground">
                      <span>
                        {`Question ${activeUserInputProgress.questionIndex + 1} / ${activeUserInput.questions.length}`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {activeUserInputIndex > 0 ? (
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() =>
                              setUserInputIndexByReq((prev) => ({
                                ...prev,
                                [activeUserInput.requestId]: Math.max(0, activeUserInputIndex - 1),
                              }))
                            }
                          >
                            {"Previous"}
                          </Button>
                        ) : null}
                        <Button
                          size="xs"
                          disabled={respondingUserInputIds.includes(activeUserInput.requestId)}
                          onClick={handleAdvanceUserInput}
                        >
                          {activeUserInputProgress.isLastQuestion ? "Submit answer" : "Next"}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {latestProposedPlan ? (
                <div className="mb-2.5 flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-foreground">
                    <ListChecksIcon className="size-4 shrink-0 text-primary" />
                    <span className="truncate">
                      {"Plan ready. Approving switches back to default mode and carries out the plan"}
                    </span>
                  </div>
                  <Button
                    size="xs"
                    disabled={implementingPlan}
                    onClick={() => void handleImplementProposedPlan()}
                  >
                    <PlayIcon className="size-3" />
                    {implementingPlan ? "Starting…" : "Approve and run"}
                  </Button>
                </div>
              ) : null}

              {queuedRuns.length > 0 ? (
                <div className="mb-2.5 flex flex-col gap-1.5 rounded-xl border border-border/65 bg-muted/25 px-3 py-2">
                  <div className="flex items-center justify-between text-2xs font-medium text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-1.5 rounded-full bg-info" />
                      {`Queued · ${queuedRuns.length}`}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    {queuedRuns.map((entry) => {
                      const canPromote =
                        queueWorkflow?.canSendNow === true ||
                        (queueWorkflow?.canPromoteToSteer === true &&
                          !entry.stopBlocksPromotion &&
                          (!entry.startsOwnTurn || queueWorkflow.promoteSkipsCompaction === true));
                      return (
                        <div
                          key={entry.run.id}
                          className="flex items-center justify-between gap-2 rounded-lg bg-background/80 px-2.5 py-1.5 text-xs"
                        >
                          <span className="min-w-0 flex-1 truncate text-foreground">
                            {entry.text ||
                              (entry.attachments.length > 0
                                ? `[${entry.attachments.length} attachments]`
                                : "(queued message)")}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            {canPromote ? (
                              <button
                                type="button"
                                aria-label="Send now, ahead of the queue"
                                onClick={() => void handlePromoteQueued(entry.run.id)}
                                className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-2xs font-medium text-primary hover:bg-muted"
                              >
                                <ArrowUpIcon className="size-3" />
                                {"Send now"}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              aria-label="Cancel queued message"
                              onClick={() => void handleCancelQueued(entry.run.id)}
                              className="rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                            >
                              <XIcon className="size-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div
                className={cn(
                  "flex flex-col gap-2.5 rounded-xl border bg-background px-3.5 py-2.5 transition-all focus-within:border-ring focus-within:ring-2 focus-within:ring-inset focus-within:ring-ring/15",
                  dragOverReply
                    ? "border-primary bg-primary/5 ring-2 ring-inset ring-primary/30"
                    : "border-border/75",
                )}
              >
                {replyAttachments.length > 0 ? (
                  <KanbanAttachmentTray
                    attachments={replyAttachments}
                    onRemove={removeReplyAttachment}
                  />
                ) : null}

                <textarea
                  ref={textareaRef}
                  rows={2}
                  value={replyText}
                  onChange={(e) => {
                    const el = e.currentTarget;
                    setReplyText(el.value);
                    el.style.height = "auto";
                    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
                  }}
                  onPaste={(e) => {
                    const files = extractClipboardFiles(e.clipboardData);
                    if (files.length > 0) {
                      e.preventDefault();
                      void addReplyFiles(files);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      if (activeUserInput) {
                        handleAdvanceUserInput();
                      } else {
                        void handleSendReply("auto");
                      }
                    } else if (
                      e.key === "ArrowUp" &&
                      !e.shiftKey &&
                      !e.altKey &&
                      !e.metaKey &&
                      userPromptHistory.length > 0 &&
                      (replyText.length === 0 || historyCursor !== null)
                    ) {
                      e.preventDefault();
                      const nextIdx =
                        historyCursor === null
                          ? userPromptHistory.length - 1
                          : Math.max(0, historyCursor - 1);
                      const recalled = userPromptHistory[nextIdx];
                      if (recalled !== undefined) {
                        setHistoryCursor(nextIdx);
                        setReplyText(recalled);
                      }
                    } else if (
                      e.key === "ArrowDown" &&
                      historyCursor !== null &&
                      !e.shiftKey &&
                      !e.altKey &&
                      !e.metaKey
                    ) {
                      e.preventDefault();
                      const nextIdx = historyCursor + 1;
                      if (nextIdx >= userPromptHistory.length) {
                        setHistoryCursor(null);
                        setReplyText("");
                      } else {
                        const recalled = userPromptHistory[nextIdx];
                        if (recalled !== undefined) {
                          setHistoryCursor(nextIdx);
                          setReplyText(recalled);
                        }
                      }
                    }
                  }}
                  placeholder={
                    activeUserInput
                      ? tk(
                          lang,
                          "也可直接输入自定义回答，回车提交…",
                          "Type a custom answer and press Enter…",
                        )
                      : item.isWorking
                        ? tk(
                            lang,
                            "思考中也可连续输入追问，回车即发…",
                            "Keep typing while thinking, press Enter to send…",
                          )
                        : tk(
                            lang,
                            "输入回复，可粘贴图片/文件，空框按 ↑ 召回上一句…",
                            "Reply, paste screenshots/files, or press ↑ to recall…",
                          )
                  }
                  className="min-h-10 max-h-40 w-full resize-none bg-transparent text-xs leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/65"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <KanbanAttachButton
                      label=""
                      onFilesSelected={(files) => void addReplyFiles(files)}
                    />
                    <KanbanVoiceButton
                      environmentId={environmentId}
                      projectId={item.thread.projectId}
                      projectName={item.projectTitle}
                      ownerKey={`kanban-modal:${item.key}`}
                      value={replyText}
                      textareaRef={textareaRef}
                      onChange={(nextText) => {
                        setHistoryCursor(null);
                        setReplyText(nextText);
                      }}
                      label={item.thread.title || item.projectTitle}
                    />
                    <KanbanModelPicker
                      environmentId={environmentId}
                      value={selectedModel}
                      onChange={setSelectedModel}
                      placement="top"
                      compact
                    />
                    <button
                      type="button"
                      onClick={() => void handleToggleInteractionMode()}
                      aria-label={
                        interactionMode === "plan"
                          ? tk(
                              lang,
                              "当前为 Plan 规划模式，点击切回默认",
                              "Plan mode active, click for Default",
                            )
                          : tk(lang, "切换为 Plan 规划模式", "Switch to Plan mode")
                      }
                      className={cn(
                        "inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-2xs font-medium transition-colors",
                        interactionMode === "plan"
                          ? "border-primary/40 bg-primary/12 text-primary"
                          : "border-transparent bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                      )}
                    >
                      <ListChecksIcon className="size-3" />
                      {interactionMode === "plan" ? "Plan" : tk(lang, "默认", "Default")}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleRuntimeMode()}
                      aria-label={
                        runtimeMode === "approval-required"
                          ? tk(
                              lang,
                              "当前为需审批模式，点击切回全权限",
                              "Supervised mode, click for Full access",
                            )
                          : tk(
                              lang,
                              "当前为全权限模式，点击切换需审批",
                              "Full access, click for Supervised mode",
                            )
                      }
                      className={cn(
                        "inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-2xs font-medium transition-colors",
                        runtimeMode === "approval-required"
                          ? "border-warning/40 bg-warning/12 text-warning"
                          : "border-transparent bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                      )}
                    >
                      {runtimeMode === "approval-required" ? (
                        <ShieldIcon className="size-3" />
                      ) : (
                        <ShieldCheckIcon className="size-3" />
                      )}
                      {runtimeMode === "approval-required"
                        ? tk(lang, "需审批", "Ask")
                        : tk(lang, "全权限", "Full")}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {item.isWorking ? (
                      <Button size="xs" variant="outline" onClick={() => void handleStopRun()}>
                        <SquareIcon className="size-3" />
                        {tk(lang, "停止", "Stop")}
                      </Button>
                    ) : null}
                    {item.isWorking ? (
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={!replyText.trim() && replyAttachments.length === 0}
                        onClick={() => void handleSendReply("queue")}
                      >
                        {tk(lang, "排队", "Queue")}
                      </Button>
                    ) : null}
                    <Button
                      size="xs"
                      disabled={!replyText.trim() && replyAttachments.length === 0}
                      onClick={() => void handleSendReply("auto")}
                    >
                      <SendHorizontalIcon className="size-3.5" />
                      {uploadingCount > 0
                        ? tk(lang, "上传中", "Uploading")
                        : tk(lang, "发送", "Send")}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {showAnySplitPane ? (
            <>
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label={tk(lang, "拖拽调整右侧预览宽度", "Resize split pane")}
                onPointerDown={startSplitResize}
                className="w-1.5 shrink-0 cursor-col-resize bg-border/40 transition-colors hover:bg-primary/50"
              />
              <div
                style={{ width: `${splitWidthPct}%` }}
                className="flex min-h-0 min-w-80 shrink-0 flex-col bg-background"
              >
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/55 bg-card px-3.5 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="min-w-0 truncate text-xs font-medium text-foreground">
                      {showFileSplitPane && activeFileSurface
                        ? (activeFileSurface.attachment?.name ??
                          activeFileSurface.relativePath ??
                          tk(lang, "文件预览", "File preview"))
                        : tk(lang, "代码改动 (Git Diff)", "Changes (Git Diff)")}
                    </span>
                    {showFileSplitPane && item.workspaceRoot ? (
                      <button
                        type="button"
                        onClick={() => {
                          setDismissedPanelRev(rightPanelRevision);
                          setShowDiffSplitPane(true);
                        }}
                        className="rounded-md bg-muted/60 px-1.5 py-0.5 text-2xs text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        {"Diff"}
                      </button>
                    ) : null}
                  </div>
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    aria-label={tk(lang, "关闭右侧分屏", "Close split pane")}
                    onClick={() => {
                      if (showFileSplitPane) setDismissedPanelRev(rightPanelRevision);
                      setShowDiffSplitPane(false);
                    }}
                  >
                    <XIcon className="size-3.5" />
                  </Button>
                </div>
                <div className="min-h-0 flex-1 overflow-hidden">
                  <Suspense
                    fallback={
                      <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                        <Loader2Icon className="size-4 animate-spin" />
                      </div>
                    }
                  >
                    {showFileSplitPane && activeFileSurface ? (
                      <FilePreviewPanel
                        key={`${environmentId}:${activeFileSurface.id}`}
                        environmentId={environmentId}
                        cwd={item.workspaceRoot ?? ""}
                        projectName={item.projectTitle}
                        projectId={item.thread.projectId}
                        threadRef={threadRef}
                        composerDraftTarget={threadRef}
                        keybindings={serverConfig?.keybindings ?? []}
                        availableEditors={serverConfig?.availableEditors ?? []}
                        openInShortcutEnabled={false}
                        relativePath={activeFileSurface.relativePath}
                        {...(activeFileSurface.attachment
                          ? { attachment: activeFileSurface.attachment }
                          : {})}
                        revealLine={activeFileSurface.revealLine ?? null}
                        revealRequestId={activeFileSurface.revealRequestId}
                        onOpenFile={(relPath, tabMode) =>
                          useRightPanelStore
                            .getState()
                            .openFile(threadRef, relPath, undefined, tabMode)
                        }
                        onNavigateFolder={(relPath, folderTrail, keepSource) =>
                          useRightPanelStore
                            .getState()
                            .navigateFolder(
                              threadRef,
                              activeFileSurface.id,
                              relPath,
                              folderTrail,
                              keepSource,
                            )
                        }
                        folderTrail={activeFileSurface.folderTrail}
                        onPendingChange={ignore}
                        selectedFilePending={false}
                        workspaceMutationId={null}
                      />
                    ) : (
                      <DiffPanel
                        mode="embedded"
                        threadRef={threadRef}
                        composerDraftTarget={threadRef}
                        workspaceMutationId={null}
                        visible={showDiffSplitPane}
                      />
                    )}
                  </Suspense>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

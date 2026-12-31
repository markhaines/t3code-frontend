/* oxlint-disable t3code/no-untranslated-copy -- personal Chinese kanban fork */
import {
  type EnvironmentThreadShell,
  resolveThreadWorkingStartedAt,
} from "@t3tools/client-runtime/state/models";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { ThreadGroup } from "@t3tools/contracts/orchestrationV2";

import type { CollectionStatus } from "./kanbanStorage";

export const SEVEN_DAYS_MS = 7 * 24 * 3_600_000;

export const PROJECT_DOT_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#84cc16",
  "#f97316",
] as const;

export type BoardColumnId = "todo" | "running" | "confirm" | "viewed";

export interface EnrichedThread {
  readonly key: string;
  readonly thread: EnvironmentThreadShell;
  readonly projectTitle: string;
  readonly projectColor: string;
  readonly workspaceRoot: string | null;
  readonly hostLabel: string;
  readonly shortHost: string;
  /** False when the thread runs on another machine. */
  readonly isPrimaryHost: boolean;
  /** The thread's group, with the icon any of its members carries. */
  readonly group: ThreadGroup | null;
  readonly isWorking: boolean;
  readonly isSettled: boolean;
  readonly isSnoozed: boolean;
  readonly isAuto: boolean;
  readonly isUnseenDone: boolean;
  readonly isNeverVisitedDone: boolean;
  readonly needsInput: boolean;
  readonly isError: boolean;
  readonly openPrCount: number;
  readonly updatedMs: number;
  readonly ageHours: number;
  readonly column: "running" | "confirm" | "viewed" | "archived";
}

export interface ProjectSummaryEntry {
  readonly key: string;
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly title: string;
  readonly color: string;
  readonly shortHost: string;
  readonly items: EnrichedThread[];
}

export interface CardSnippet {
  readonly text: string;
  readonly tone: "error" | "warning" | "primary" | "muted";
}

export function hashColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return PROJECT_DOT_COLORS[hash % PROJECT_DOT_COLORS.length]!;
}

export function shortenHost(label: string): string {
  if (/primary|this machine|local|本机/i.test(label)) return "Local";
  if (/mac\s*mini/i.test(label)) return "Mini";
  if (/air/i.test(label)) return "Air";
  if (/win/i.test(label)) return "Win";
  return label.length > 8 ? `${label.slice(0, 8)}…` : label;
}

export function formatAge(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0.15) return "just now";
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m ago`;
  if (hours < 24) return `${Math.round(hours)}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export function isAutomatedThread(thread: EnvironmentThreadShell): boolean {
  const id = String(thread.id);
  if (id.startsWith("thread:project:") || id.startsWith("thread:subagent:")) return true;
  if (thread.workflowRun !== null) return true;
  if (thread.source?.createdBy === "agent") return true;
  return false;
}

/** Orders by run start, because a working thread's last activity changes every few seconds. */
export function comparePinnedThenRunStart(a: EnrichedThread, b: EnrichedThread): number {
  const startMs = ({ thread }: EnrichedThread) =>
    Date.parse(resolveThreadWorkingStartedAt(thread) ?? thread.createdAt);
  return (
    Number(b.thread.pinnedAt !== null) - Number(a.thread.pinnedAt !== null) ||
    startMs(b) - startMs(a) ||
    a.key.localeCompare(b.key)
  );
}

export function isCompletedRunStatus(thread: EnvironmentThreadShell): boolean {
  const completedAt = thread.latestRun?.completedAt;
  if (!completedAt) return false;
  const runStatus = thread.latestRun?.status;
  return runStatus !== "interrupted" && runStatus !== "cancelled" && runStatus !== "failed";
}

export function collectionStatusLabel(status: CollectionStatus): string {
  switch (status) {
    case "planned":
      return "Not started";
    case "in_progress":
      return "In progress";
    case "review":
      return "Awaiting review";
    case "done":
      return "Accepted";
  }
}

export function cleanSnippetLine(raw: string): string {
  const firstMeaningful =
    raw
      .split(/\r?\n/)
      .map((line) =>
        line
          .replace(/^[\s>#*-]+/, "")
          .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
          .replace(/[`*_~]+/g, "")
          .trim(),
      )
      .find((line) => line.length > 0) ?? "";
  const compact = firstMeaningful.replace(/\s+/g, " ");
  return compact.length > 72 ? `${compact.slice(0, 72)}…` : compact;
}

export function extractCardSnippet(item: EnrichedThread): CardSnippet | null {
  if (item.isError) {
    const err = item.thread.runtime?.lastError?.trim();
    return {
      text: err ? cleanSnippetLine(err) : "Run stopped with an error",
      tone: "error",
    };
  }
  if (item.thread.hasPendingApprovals) {
    return { text: "Waiting for command approval", tone: "warning" };
  }
  if (item.thread.hasPendingUserInput) {
    return { text: "Waiting for your answer", tone: "warning" };
  }
  if (item.thread.hasActionableProposedPlan) {
    return { text: "Plan ready, click to approve", tone: "primary" };
  }
  if (item.thread.goal?.objective) {
    return { text: cleanSnippetLine(item.thread.goal.objective), tone: "muted" };
  }
  return null;
}

import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";

export type KanbanViewMode = "board" | "projects" | "list";
export type KanbanScopeFilter = "all" | "human" | "auto";
export type KanbanPriority = "high" | "normal" | "low";
export type CollectionStatus = "planned" | "in_progress" | "review" | "done";
export type TodoColumnFilter = "all" | "high";

export interface KanbanTodoItem {
  readonly id: string;
  readonly title: string;
  readonly prompt: string;
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly projectTitle: string;
  readonly hostLabel: string;
  readonly priority: KanbanPriority;
  readonly modelSelection?: ModelSelection | null;
  readonly createdAt: string;
}

export interface KanbanCollection {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly status: CollectionStatus;
  readonly threadKeys: readonly string[];
  readonly notes: string;
  readonly updatedAt: string;
}

export const ACTIVE_WITHIN_HOURS = [1, 12, 48] as const;

export interface KanbanPrefs {
  readonly view: KanbanViewMode;
  readonly scope: KanbanScopeFilter;
  readonly envFilter: string;
  readonly projectFilter: string;
  readonly collectionFilter: string;
  /** Hides viewed threads idle for longer than this. Null shows all ages. */
  readonly activeWithinHours: (typeof ACTIVE_WITHIN_HOURS)[number] | null;
  readonly notifyOnReview: boolean;
  readonly showTodoColumn: boolean;
  readonly todoCategory: TodoColumnFilter;
  readonly focusMode?: boolean;
}

const TODOS_KEY = "t3code:kanban:todos:v1";
const COLLECTIONS_KEY = "t3code:kanban:collections:v1";
const PREFS_KEY = "t3code:kanban:prefs:v2";

export const DEFAULT_PREFS: KanbanPrefs = {
  view: "board",
  scope: "human",
  envFilter: "ALL",
  projectFilter: "ALL",
  collectionFilter: "ALL",
  activeWithinHours: null,
  notifyOnReview: true,
  showTodoColumn: true,
  todoCategory: "all",
  focusMode: false,
};

export const COLLECTION_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
] as const;

export function loadKanbanTodos(): readonly KanbanTodoItem[] {
  try {
    const raw = localStorage.getItem(TODOS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as KanbanTodoItem[]) : [];
  } catch {
    return [];
  }
}

export function saveKanbanTodos(items: readonly KanbanTodoItem[]): void {
  try {
    localStorage.setItem(TODOS_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function loadKanbanCollections(): readonly KanbanCollection[] {
  try {
    const raw = localStorage.getItem(COLLECTIONS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as KanbanCollection[]) : [];
  } catch {
    return [];
  }
}

export function saveKanbanCollections(items: readonly KanbanCollection[]): void {
  try {
    localStorage.setItem(COLLECTIONS_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function loadKanbanPrefs(): KanbanPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<KanbanPrefs> & { hideStale48h?: boolean };
    const todoCategory: TodoColumnFilter = parsed.todoCategory === "high" ? "high" : "all";
    // Before the 1h and 12h choices this was a single 48h switch.
    const { hideStale48h, ...stored } = parsed;
    const activeWithinHours =
      stored.activeWithinHours === undefined && hideStale48h
        ? 48
        : (ACTIVE_WITHIN_HOURS.find((hours) => hours === stored.activeWithinHours) ?? null);
    return { ...DEFAULT_PREFS, ...stored, todoCategory, activeWithinHours };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveKanbanPrefs(prefs: KanbanPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function createKanbanId(prefix: string): string {
  return `${prefix}:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`;
}

export function isoHoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 3_600_000).toISOString();
}

export function nowIsoString(): string {
  return new Date().toISOString();
}

export function playSoftNotificationTone(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.24);
  } catch {
    // ignore audio block
  }
}

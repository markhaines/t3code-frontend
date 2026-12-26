import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { RunId, ThreadId, TurnItemId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2ProjectedTurnItem } from "@t3tools/contracts/orchestrationV2";
import * as DateTime from "effect/DateTime";
import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { render } from "../../../test/render";
import { makeThreadFixture } from "../../test-fixtures";
import { ThreadTagsDialogHost, openThreadTagsDialog } from "../ThreadTagsDialog";
import { useSidebarTagFilter } from "../sidebar/ThreadTags";
import { KanbanHeaderBar } from "./KanbanHeaderBar";
import { KanbanThreadCard } from "./KanbanThreadCard";
import { type KanbanPrefs, loadKanbanPrefs } from "./kanbanStorage";
import { type EnrichedThread, comparePinnedThenRunStart } from "./kanbanTypes";

const thread = (id: string, title: string, tags: readonly string[]) =>
  makeThreadFixture({ id: ThreadId.make(id), title, tags });

const threads = [
  thread("1", "Write the release notes", ["Work"]),
  thread("2", "Fix the boiler schedule", ["Home"]),
  thread("3", "Tidy the inbox", ["Misc"]),
];

const feed = vi.hoisted(() => ({ rows: [] as unknown[] }));

// oxlint-disable-next-line t3code/no-mock-soup-in-tests -- the dialog and the live step only need plain data
vi.mock(import("../../state/entities"), async (original) => ({
  ...(await original()),
  useQuietThreadShells: () => threads,
  useThreadVisibleTurnItems: () => feed.rows as OrchestrationV2ProjectedTurnItem[],
}));

const noop = () => {};

function Card(props: {
  thread: EnvironmentThreadShell;
  onOpen?: (item: EnrichedThread) => void;
  extra?: Partial<EnrichedThread>;
}) {
  const item: EnrichedThread = {
    workspaceRoot: null,
    hostLabel: "Local",
    isWorking: false,
    isSettled: false,
    isSnoozed: false,
    isAuto: false,
    isUnseenDone: false,
    isNeverVisitedDone: false,
    needsInput: false,
    isError: false,
    updatedMs: 0,
    key: props.thread.id,
    thread: props.thread,
    projectTitle: "Project",
    projectColor: "#888",
    shortHost: "Local",
    isPrimaryHost: true,
    group: null,
    ageHours: 1,
    openPrCount: 0,
    column: "viewed",
    ...props.extra,
  };
  return (
    <KanbanThreadCard
      item={item}
      isEditing={false}
      collections={[]}
      tagMenuOpen={false}
      onDragStart={noop}
      onOpen={props.onOpen ?? noop}
      onSettle={noop}
      onUnsettle={noop}
      onStartRename={noop}
      onCommitRename={noop}
      onCancelRename={noop}
      onTogglePin={noop}
      onToggleTagMenu={noop}
      onCloseTagMenu={noop}
      onToggleCollection={noop}
    />
  );
}

function Header(props: { updatePrefs?: (next: Partial<KanbanPrefs>) => void }) {
  return (
    <KanbanHeaderBar
      prefs={loadKanbanPrefs()}
      updatePrefs={props.updatePrefs ?? noop}
      search=""
      setSearch={noop}
      searchInputRef={{ current: null }}
      environments={[]}
      envCounts={new Map()}
      activeProjects={[]}
      knownTags={["Work", "Home"]}
      collections={[]}
      addingCollection={false}
      setAddingCollection={noop}
      colName=""
      setColName={noop}
      onCreateCollection={noop}
      onCycleCollectionStatus={noop}
      onDeleteCollection={noop}
      onOpenNewTask={noop}
      todoCollapsedCount={0}
    />
  );
}

it("opens the thread on one click, and filters instead when the click is on a tag", async () => {
  useSidebarTagFilter.setState({ tag: null });
  const onOpen = vi.fn();
  await using screen = await render(<Card thread={threads[0]!} onOpen={onOpen} />);

  await screen.getByRole("button", { name: "Filter by tag Work" }).click();
  expect(useSidebarTagFilter.getState().tag).toBe("Work");
  expect(onOpen).not.toHaveBeenCalled();

  await screen.getByText("Write the release notes").click();
  expect(onOpen).toHaveBeenCalledTimes(1);
});

it("sets and clears the shared tag filter from the header", async () => {
  useSidebarTagFilter.setState({ tag: null });
  await using screen = await render(<Header />);
  const select = screen.getByRole("combobox", { name: "Filter by tag" });

  await select.selectOptions("Home");
  expect(useSidebarTagFilter.getState().tag).toBe("Home");
  await select.selectOptions("All tags");
  expect(useSidebarTagFilter.getState().tag).toBeNull();

  // A saved filter whose tag has gone still shows, so it can be cleared.
  useSidebarTagFilter.setState({ tag: "Gone" });
  await expect.element(select).toHaveValue("#Gone");
});

it("colors a tag everywhere from the tags dialog, whatever its capitals", async () => {
  await using screen = await render(
    <>
      <Card thread={thread("4", "Lowercase", ["home"])} />
      <Card thread={thread("5", "Object method", ["constructor"])} />
      <ThreadTagsDialogHost />
    </>,
  );
  const chip = screen.getByRole("button", { name: "Filter by tag home", includeHidden: true });
  const orange = page.getByRole("button", { name: "Orange" });
  await expect.element(chip).not.toHaveClass("text-orange-600");

  openThreadTagsDialog(threads[1]!);
  await page.getByRole("button", { name: "Color Home" }).click();
  await orange.click();
  await expect.element(orange).toHaveAttribute("aria-pressed", "true");
  await expect.element(chip).toHaveClass("text-orange-600");

  // Picking it again goes back to the automatic color.
  await orange.click();
  await expect.element(orange).toHaveAttribute("aria-pressed", "false");
  await expect.element(chip).not.toHaveClass("text-orange-600");
});

it("names the group and says what a waiting thread needs", async () => {
  const group = { id: "g1", name: "Homelab" };
  await render(
    <>
      <Card
        thread={{ ...threads[0]!, hasPendingUserInput: true }}
        extra={{ group, needsInput: true, column: "confirm" }}
      />
      <Card thread={threads[1]!} extra={{ isPrimaryHost: false, shortHost: "Mini" }} />
    </>,
  );
  await expect.element(page.getByText("Homelab")).toBeVisible();
  await expect.element(page.getByText("Answer", { exact: true })).toBeVisible();
  // Without a group the card falls back to its project, and names a machine that is not this one.
  await expect.element(page.getByText("Project", { exact: true })).toBeVisible();
  await expect.element(page.getByText("· Mini")).toBeVisible();
});

it("keeps the project and age beside the status, and a rerun after an error shows its timer", async () => {
  const group = { id: "g1", name: "Homelab" };
  await using screen = await render(
    <>
      <Card thread={threads[0]!} extra={{ group, isError: true, column: "confirm" }} />
      <Card thread={threads[1]!} extra={{ isError: true, isWorking: true, column: "running" }} />
    </>,
  );
  await expect.element(screen.getByText("· Project")).toBeVisible();
  await expect.element(screen.getByText("1h ago")).toBeVisible();
  expect(screen.getByText("Failed", { exact: true }).elements()).toHaveLength(1);
});

const now = DateTime.makeUnsafe("2026-01-01T00:00:00.000Z");
const row = (position: number, fields: Record<string, unknown>) => {
  const id = TurnItemId.make(`item-${position}`);
  const threadId = ThreadId.make("1");
  return {
    position,
    visibility: "local",
    sourceThreadId: threadId,
    sourceItemId: id,
    item: {
      id,
      threadId,
      runId: RunId.make("run"),
      nodeId: null,
      providerThreadId: null,
      providerTurnId: null,
      nativeItemRef: null,
      parentItemId: null,
      ordinal: position,
      status: "running",
      title: null,
      startedAt: now,
      completedAt: null,
      updatedAt: now,
      ...fields,
    },
  };
};

it("says what a running thread is doing: its step, then what it writes", async () => {
  const prompt = row(0, {
    type: "user_message",
    messageId: "m0",
    inputIntent: "turn_start",
    text: "Fix the tests",
    attachments: [],
  });
  const command = row(1, { type: "command_execution", input: "vitest run" });
  const reply = row(2, {
    type: "assistant_message",
    messageId: "m2",
    text: "All **tests** pass now",
    streaming: true,
  });
  const card = <Card thread={threads[0]!} extra={{ isWorking: true, column: "running" }} />;

  feed.rows = [];
  await using screen = await render(card);
  await expect.element(screen.getByText("Working", { exact: true })).toBeVisible();

  feed.rows = [prompt, command];
  await using second = await render(card);
  await expect.element(second.getByText("Running vitest")).toBeVisible();

  feed.rows = [prompt, command, reply];
  await using third = await render(card);
  await expect.element(third.getByText("All tests pass now")).toBeVisible();
  feed.rows = [];
});

it("orders running cards by run start, whatever they did last", () => {
  const running = (id: string, startedAt: string, updatedMs: number, pinnedAt: string | null) =>
    ({
      key: id,
      updatedMs,
      thread: { ...threads[0]!, pinnedAt, runtime: { activityStartedAt: startedAt } },
    }) as EnrichedThread;
  const items = [
    running("old-but-busy", "2026-01-01T10:00:00.000Z", 9, null),
    running("new", "2026-01-01T11:00:00.000Z", 1, null),
    running("pinned", "2026-01-01T09:00:00.000Z", 0, "2026-01-01T09:00:00.000Z"),
  ];
  expect(items.toSorted(comparePinnedThenRunStart).map((item) => item.key)).toEqual([
    "pinned",
    "new",
    "old-but-busy",
  ]);
});

it("carries the old 48h switch over, and offers shorter limits", async () => {
  const key = "t3code:kanban:prefs:v2";
  localStorage.setItem(key, JSON.stringify({ hideStale48h: true }));
  try {
    const updatePrefs = vi.fn();
    await using screen = await render(<Header updatePrefs={updatePrefs} />);
    await expect
      .element(screen.getByRole("button", { name: "48h" }))
      .toHaveAttribute("aria-pressed", "true");
    await screen.getByRole("button", { name: "1h", exact: true }).click();
    expect(updatePrefs).toHaveBeenCalledWith({ activeWithinHours: 1 });

    // Once a choice is saved, All stays All.
    localStorage.setItem(key, JSON.stringify({ hideStale48h: true, activeWithinHours: null }));
    expect(loadKanbanPrefs().activeWithinHours).toBeNull();
  } finally {
    localStorage.removeItem(key);
  }
});

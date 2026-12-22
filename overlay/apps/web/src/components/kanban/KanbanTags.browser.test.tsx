import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { ThreadId } from "@t3tools/contracts";
import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { render } from "../../../test/render";
import { makeThreadFixture } from "../../test-fixtures";
import { ThreadTagsDialogHost, openThreadTagsDialog } from "../ThreadTagsDialog";
import { useSidebarTagFilter } from "../sidebar/ThreadTags";
import { KanbanHeaderBar } from "./KanbanHeaderBar";
import { KanbanThreadCard } from "./KanbanThreadCard";
import { loadKanbanPrefs } from "./kanbanStorage";
import type { EnrichedThread } from "./kanbanTypes";

const thread = (id: string, title: string, tags: readonly string[]) =>
  makeThreadFixture({ id: ThreadId.make(id), title, tags });

const threads = [
  thread("1", "Write the release notes", ["Work"]),
  thread("2", "Fix the boiler schedule", ["Home"]),
  thread("3", "Tidy the inbox", ["Misc"]),
];

// oxlint-disable-next-line t3code/no-mock-soup-in-tests -- the dialog only needs a list of threads
vi.mock(import("../../state/entities"), async (original) => ({
  ...(await original()),
  useQuietThreadShells: () => threads,
}));

const noop = () => {};

function Card(props: { thread: EnvironmentThreadShell; onOpen?: (item: EnrichedThread) => void }) {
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
    ageHours: 1,
    openPrCount: 0,
    column: "viewed",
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

function Header() {
  return (
    <KanbanHeaderBar
      prefs={loadKanbanPrefs()}
      updatePrefs={noop}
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

import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { ThreadId } from "@t3tools/contracts/baseSchemas";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { expect, it, vi } from "vite-plus/test";

import { render } from "../../../test/render";
import { I18nProvider } from "../../i18n/I18nProvider";
import { makeThreadFixture } from "../../test-fixtures";
import { SidebarProvider } from "../ui/sidebar";
import { forgetBoardExit } from "./boardReturn";
import { KanbanPage } from "./KanbanPage";
import { ThreadSettleButton } from "./ThreadSettleButton";

const thread = makeThreadFixture({
  id: ThreadId.make("thread-1"),
  title: "Write the release notes",
});
const threadRef = scopeThreadRef(thread.environmentId, thread.id);
const threadPath = `/${thread.environmentId}/${thread.id}`;
const settle = vi.hoisted(() => vi.fn());
const shell = vi.hoisted(() => ({ settledOverride: null as "settled" | null }));

// oxlint-disable-next-line t3code/no-mock-soup-in-tests -- the board needs one thread and no server
vi.mock(import("../../state/entities"), async (original) => ({
  ...(await original()),
  useVisibleThreadShells: () => [thread],
  useThreadShell: () => ({ ...thread, ...shell }),
}));
// oxlint-disable-next-line t3code/no-mock-soup-in-tests -- records the settle instead of sending it
vi.mock(import("../../hooks/useThreadActions"), async (original) => ({
  ...(await original()),
  useThreadActions: () => ({ settleThread: settle }) as never,
}));

function open(path: string, settledOverride: "settled" | null = null) {
  forgetBoardExit();
  shell.settledOverride = settledOverride;
  settle.mockReset().mockResolvedValue(AsyncResult.success(undefined));
  const root = createRootRoute();
  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({
        getParentRoute: () => root,
        path: "/kanban",
        component: () => (
          <SidebarProvider>
            <KanbanPage />
          </SidebarProvider>
        ),
      }),
      createRoute({
        getParentRoute: () => root,
        path: "/$environmentId/$threadId",
        component: () => <ThreadSettleButton threadRef={threadRef} />,
      }),
    ]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const screen = render(
    <I18nProvider>
      <RouterProvider router={router as never} />
    </I18nProvider>,
    { router: false },
  );
  return { router, screen };
}

it("goes from a card to the thread, and back to the board once it is settled", async () => {
  const { router, screen } = open("/kanban");
  await using page = await screen;
  await page.getByText("Write the release notes").click();
  await expect.poll(() => router.state.location.pathname).toBe(threadPath);

  await page.getByRole("button", { name: "Settle", exact: true }).click();
  expect(settle).toHaveBeenCalledExactlyOnceWith(threadRef);
  await expect.poll(() => router.state.location.pathname).toBe("/kanban");
});

it("stays put when the thread was not opened from the board", async () => {
  const { router, screen } = open(threadPath);
  await using page = await screen;
  await page.getByRole("button", { name: "Settle", exact: true }).click();
  await expect.poll(() => settle.mock.calls.length).toBe(1);
  expect(router.state.location.pathname).toBe(threadPath);
});

it("hides once the thread is settled", async () => {
  const { screen } = open(threadPath, "settled");
  await using page = await screen;
  await expect.element(page.getByRole("button", { name: "Settle" })).not.toBeInTheDocument();
});

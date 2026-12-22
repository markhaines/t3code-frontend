// The thread path last opened from the board. In memory only, so a reload forgets it.
let boardThreadPath: string | null = null;

/** Records where the board sent you. Called for every navigation away from it. */
export function rememberBoardExit(pathname: string): void {
  boardThreadPath = pathname;
}

/** Picking another thread in the sidebar means you no longer came from the board. */
export function forgetBoardExit(): void {
  boardThreadPath = null;
}

export function openedFromBoard(pathname: string): boolean {
  return boardThreadPath === pathname;
}

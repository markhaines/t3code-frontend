import { ArrowUpCircleIcon, CheckIcon, CopyIcon, ExternalLinkIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "../ui/button";
import { toastManager } from "../ui/toast";
import { tk, useKanbanLang } from "./kanbanI18n";

export const KANBAN_CURRENT_RELEASE = "v0.1.17-kanban.1";
const REPO = "fingerless-527/t3code-kanban";
const STORAGE_KEY = "t3.kanban.update-check.v1";
// Off in this fork: we build from source, so upstream's release installer does not apply.
const UPDATE_CHECK_ENABLED: boolean = false;
const CHECK_INTERVAL_MS = 24 * 3_600_000;

interface CachedUpdateCheck {
  readonly checkedAt: number;
  readonly latestTag: string;
  readonly htmlUrl: string;
  readonly body: string;
  readonly dismissedTag?: string;
}

function parseReleaseTuple(tag: string): [number, number, number, number] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-kanban\.(\d+))?/i.exec(tag.trim());
  if (!match) return null;
  return [
    Number(match[1] ?? 0),
    Number(match[2] ?? 0),
    Number(match[3] ?? 0),
    Number(match[4] ?? 0),
  ];
}

function isNewerTag(candidate: string, current: string): boolean {
  const a = parseReleaseTuple(candidate);
  const b = parseReleaseTuple(current);
  if (!a || !b) return false;
  for (let i = 0; i < 4; i += 1) {
    if (a[i]! !== b[i]!) return a[i]! > b[i]!;
  }
  return false;
}

function loadCachedCheck(): CachedUpdateCheck | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CachedUpdateCheck;
  } catch {
    return null;
  }
}

function saveCachedCheck(value: CachedUpdateCheck): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

const MAC_UPDATE_CMD =
  "curl -fsSL https://raw.githubusercontent.com/fingerless-527/t3code-kanban/main/scripts/install-release.sh | bash";

export function KanbanUpdateBadge() {
  const lang = useKanbanLang();
  const [info, setInfo] = useState<CachedUpdateCheck | null>(() => loadCachedCheck());
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- silently checks GitHub releases/latest at most once every 24h
  useEffect(() => {
    if (!UPDATE_CHECK_ENABLED) return;
    const cached = loadCachedCheck();
    if (cached && Date.now() - cached.checkedAt < CHECK_INTERVAL_MS) {
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    void fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      signal: controller.signal,
      headers: { Accept: "application/vnd.github+json" },
    })
      .then(async (res) => {
        if (!res.ok) return;
        const json = (await res.json()) as {
          readonly tag_name?: string;
          readonly html_url?: string;
          readonly body?: string;
        };
        if (cancelled || !json.tag_name) return;
        const next: CachedUpdateCheck = {
          checkedAt: Date.now(),
          latestTag: json.tag_name,
          htmlUrl: json.html_url || `https://github.com/${REPO}/releases/latest`,
          body: (json.body ?? "").slice(0, 600),
          ...(cached?.dismissedTag ? { dismissedTag: cached.dismissedTag } : {}),
        };
        saveCachedCheck(next);
        setInfo(next);
      })
      .catch(() => {
        // silent offline failure
      })
      .finally(() => {
        window.clearTimeout(timer);
      });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  if (
    !info ||
    !isNewerTag(info.latestTag, KANBAN_CURRENT_RELEASE) ||
    info.dismissedTag === info.latestTag
  ) {
    return null;
  }

  const handleCopy = () => {
    void navigator.clipboard?.writeText(MAC_UPDATE_CMD).then(() => {
      setCopied(true);
      toastManager.add({
        type: "success",
        title: tk(
          lang,
          "已复制更新命令，跑完后按 ⌘R 刷新即可",
          "Update command copied. Press Cmd+R after running.",
        ),
      });
      window.setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleDismiss = () => {
    const next: CachedUpdateCheck = { ...info, dismissedTag: info.latestTag };
    saveCachedCheck(next);
    setInfo(next);
    setOpen(false);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-7 items-center gap-1 rounded-lg bg-primary/12 px-2 text-2xs font-medium text-primary transition-colors hover:bg-primary/20"
      >
        <ArrowUpCircleIcon className="size-3.5" />
        <span>
          {tk(lang, `有新版 ${info.latestTag.replace(/^v/, "")}`, `Update ${info.latestTag}`)}
        </span>
      </button>

      {open ? (
        <div className="absolute top-9 right-0 z-50 w-80 rounded-xl border border-border/80 bg-popover p-3.5 shadow-xl ring-1 ring-border/30">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground">
              {tk(lang, `发现新版本 ${info.latestTag}`, `New release ${info.latestTag}`)}
            </span>
            <button
              type="button"
              aria-label={tk(lang, "忽略此版本提醒", "Dismiss update notice")}
              onClick={handleDismiss}
              className="rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <XIcon className="size-3.5" />
            </button>
          </div>
          {info.body ? (
            <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-2xs leading-relaxed text-muted-foreground">
              {info.body}
            </p>
          ) : null}
          <div className="mt-3 flex items-center justify-between gap-2">
            <Button size="xs" onClick={handleCopy}>
              {copied ? <CheckIcon className="size-3" /> : <CopyIcon className="size-3" />}
              {copied
                ? tk(lang, "已复制命令", "Copied")
                : tk(lang, "复制一行更新命令", "Copy update cmd")}
            </Button>
            <a
              href={info.htmlUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-2xs font-medium text-muted-foreground hover:text-foreground"
            >
              <span>{tk(lang, "查看 Release", "View release")}</span>
              <ExternalLinkIcon className="size-3" />
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}

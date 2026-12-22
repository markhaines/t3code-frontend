/* oxlint-disable t3code/no-untranslated-copy -- personal Chinese kanban fork */
import {
  PROVIDER_SEND_TURN_MAX_ATTACHMENTS,
  PROVIDER_SEND_TURN_MAX_FILE_BYTES,
  PROVIDER_SEND_TURN_MAX_IMAGE_BYTES,
  type ChatAttachment,
  type EnvironmentId,
} from "@t3tools/contracts";
import { FileIcon, PaperclipIcon, XIcon } from "lucide-react";
import { useRef } from "react";

import type {
  ComposerFileAttachment,
  ComposerImageAttachment,
  DraftId,
} from "../../composerDraftStore";
import { useComposerDraftStore } from "../../composerDraftStore";
import {
  awaitAttachmentUploads,
  getUploadedAttachments,
  releaseAttachmentUpload,
  startAttachmentUpload,
} from "../../lib/attachmentUploadQueue";
import { compressImageToByteLimit, readFileAsDataUrl } from "../../lib/imageCompression";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { environmentServerConfigsAtom } from "../../state/server";
import {
  classifyComposerAttachmentFile,
  composerFileAttachmentMimeType,
  normalizeComposerImageFileMimeType,
  readComposerImageBytes,
} from "../chat/composerAttachmentFiles";
import { splitTransferredFiles } from "../chat/workspaceFileDrop";

export type KanbanStagedAttachment = ComposerImageAttachment | ComposerFileAttachment;

export type KanbanUploadedAttachment =
  | ChatAttachment
  | {
      readonly type: "image";
      readonly id: string;
      readonly name: string;
      readonly mimeType: string;
      readonly sizeBytes: number;
      readonly dataUrl: string;
    };

const MAX_KANBAN_ATTACHMENTS = Math.min(PROVIDER_SEND_TURN_MAX_ATTACHMENTS, 20);

function formatFileBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

let attachmentSeq = 0;

function createAttachmentId(prefix: "img" | "file"): string {
  attachmentSeq += 1;
  const rand = Math.random().toString(36).slice(2, 10);
  return `kb_${prefix}_${Date.now().toString(36)}_${attachmentSeq}_${rand}`;
}

export function extractClipboardFiles(clipboardData: DataTransfer): File[] {
  const { files } = splitTransferredFiles(clipboardData);
  return files;
}

export function extractDropFiles(dataTransfer: DataTransfer): File[] {
  if (!dataTransfer.types.includes("Files")) return [];
  const { files } = splitTransferredFiles(dataTransfer);
  return files;
}

export async function stageKanbanFiles(
  rawFiles: readonly File[],
  existingCount = 0,
): Promise<{
  readonly added: KanbanStagedAttachment[];
  readonly warnings: string[];
}> {
  const added: KanbanStagedAttachment[] = [];
  const warnings: string[] = [];
  const remainingSlots = Math.max(0, MAX_KANBAN_ATTACHMENTS - existingCount);

  if (remainingSlots === 0 && rawFiles.length > 0) {
    warnings.push(`At most ${MAX_KANBAN_ATTACHMENTS} images or files per message`);
    return { added, warnings };
  }

  for (const sourceFile of rawFiles) {
    if (added.length >= remainingSlots) {
      warnings.push(`Attachment limit reached (${MAX_KANBAN_ATTACHMENTS}), extra files skipped`);
      break;
    }

    const normalized = normalizeComposerImageFileMimeType(sourceFile);
    const kind = classifyComposerAttachmentFile(normalized);

    if (kind === "image") {
      const compressed = await compressImageToByteLimit(
        normalized,
        PROVIDER_SEND_TURN_MAX_IMAGE_BYTES,
      );
      if (compressed.ok) {
        await readComposerImageBytes(compressed.file);
        const name = compressed.file.name || normalized.name || "pasted-image.png";
        const mimeType = compressed.file.type || normalized.type || "image/png";
        added.push({
          type: "image",
          id: createAttachmentId("img"),
          name,
          mimeType,
          sizeBytes: compressed.file.size,
          previewUrl: URL.createObjectURL(compressed.file),
          file: compressed.file,
        });
        continue;
      }
      // If image couldn't be compressed/decoded (e.g. special format), fall through as generic file if within limit
      if (normalized.size > PROVIDER_SEND_TURN_MAX_FILE_BYTES) {
        warnings.push(`${normalized.name || "Image"} is too large to attach`);
        continue;
      }
    }

    if (normalized.size > PROVIDER_SEND_TURN_MAX_FILE_BYTES) {
      warnings.push(
        `${normalized.name || "File"} exceeds ${formatFileBytes(PROVIDER_SEND_TURN_MAX_FILE_BYTES)} limit`,
      );
      continue;
    }

    added.push({
      type: "file",
      id: createAttachmentId("file"),
      name: normalized.name || "attachment",
      mimeType: composerFileAttachmentMimeType(normalized),
      sizeBytes: normalized.size,
      file: normalized,
    });
  }

  return { added, warnings };
}

export function revokeKanbanAttachments(attachments: readonly KanbanStagedAttachment[]): void {
  for (const att of attachments) {
    if (att.type === "image" && att.previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(att.previewUrl);
    }
    releaseAttachmentUpload(att.id);
  }
}

export async function uploadKanbanAttachmentsForTurn(
  environmentId: EnvironmentId,
  attachments: readonly KanbanStagedAttachment[],
): Promise<KanbanUploadedAttachment[]> {
  if (attachments.length === 0) return [];

  const serverConfig = appAtomRegistry.get(environmentServerConfigsAtom).get(environmentId) ?? null;
  const supportsUploads = serverConfig !== null;

  if (supportsUploads) {
    for (const att of attachments) {
      startAttachmentUpload({ environmentId, image: att });
    }
    await awaitAttachmentUploads(attachments.map((a) => a.id));
    const uploaded = getUploadedAttachments({ environmentId, images: attachments });
    if (uploaded && uploaded.length === attachments.length) {
      return uploaded;
    }
    throw new Error("Some images or files failed to upload. Check that machine is connected, then try again");
  }

  // Fallback for servers without upload capability: inline images as data URLs
  const result: KanbanUploadedAttachment[] = [];
  for (const att of attachments) {
    if (att.type !== "image") {
      throw new Error(`That machine does not accept non-image files: ${att.name}`);
    }
    result.push({
      type: "image",
      id: att.id,
      name: att.name,
      mimeType: att.mimeType,
      sizeBytes: att.sizeBytes,
      dataUrl: await readFileAsDataUrl(att.file),
    });
  }
  return result;
}

/**
 * Hands off staged attachments directly into a newly opened T3 thread draft.
 * Ownership of image preview blob URLs transfers to composerDraftStore (do not revoke after calling).
 */
export function attachStagedFilesToDraft(
  draftId: DraftId,
  attachments: readonly KanbanStagedAttachment[],
): void {
  if (attachments.length === 0) return;
  const images: ComposerImageAttachment[] = [];
  const files: ComposerFileAttachment[] = [];
  for (const att of attachments) {
    if (att.type === "image") {
      images.push(att);
    } else {
      files.push(att);
    }
  }
  const store = useComposerDraftStore.getState();
  if (images.length > 0) {
    store.addImages(draftId, images, { allowDuplicates: true });
  }
  if (files.length > 0) {
    store.addFiles(draftId, files, { allowDuplicates: true });
  }
}

/**
 * Session-scoped attachment store for queued manual kanban todos ("+ 记一条"),
 * so pasted screenshots/files travel into the new T3 thread when launched or dragged.
 */
const queuedTodoAttachments = new Map<string, KanbanStagedAttachment[]>();

export function setQueuedTodoAttachments(
  todoId: string,
  attachments: readonly KanbanStagedAttachment[],
): void {
  if (attachments.length === 0) {
    queuedTodoAttachments.delete(todoId);
    return;
  }
  queuedTodoAttachments.set(todoId, [...attachments]);
}

export function getQueuedTodoAttachmentCount(todoId: string): number {
  return queuedTodoAttachments.get(todoId)?.length ?? 0;
}

export function takeQueuedTodoAttachments(todoId: string): KanbanStagedAttachment[] {
  const found = queuedTodoAttachments.get(todoId) ?? [];
  queuedTodoAttachments.delete(todoId);
  return found;
}

export function deleteQueuedTodoAttachments(todoId: string): void {
  const found = queuedTodoAttachments.get(todoId);
  if (found) {
    revokeKanbanAttachments(found);
    queuedTodoAttachments.delete(todoId);
  }
}

interface KanbanAttachmentTrayProps {
  readonly attachments: readonly KanbanStagedAttachment[];
  readonly onRemove: (id: string) => void;
  readonly compact?: boolean;
}

export function KanbanAttachmentTray({
  attachments,
  onRemove,
  compact = false,
}: KanbanAttachmentTrayProps) {
  if (attachments.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {attachments.map((att) =>
        att.type === "image" ? (
          <div
            key={att.id}
            className={
              compact
                ? "group relative size-11 shrink-0 overflow-hidden rounded-md border border-border bg-muted/40"
                : "group relative size-12 shrink-0 overflow-hidden rounded-lg border border-border bg-muted/40"
            }
          >
            <img src={att.previewUrl} alt={att.name} className="size-full object-cover" />
            <button
              type="button"
              aria-label={`Remove ${att.name}`}
              onClick={() => onRemove(att.id)}
              className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full bg-background/85 text-foreground shadow-xs hover:bg-destructive hover:text-destructive-foreground"
            >
              <XIcon className="size-2.5" />
            </button>
          </div>
        ) : (
          <div
            key={att.id}
            className="inline-flex max-w-48 items-center gap-1 rounded-md border border-border bg-muted/50 px-2 py-1 text-2xs text-foreground"
          >
            <FileIcon className="size-3 shrink-0 text-muted-foreground" />
            <span className="truncate font-medium">{att.name}</span>
            <span className="shrink-0 text-muted-foreground">{formatFileBytes(att.sizeBytes)}</span>
            <button
              type="button"
              aria-label={`Remove ${att.name}`}
              onClick={() => onRemove(att.id)}
              className="ml-0.5 shrink-0 rounded-full p-0.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
            >
              <XIcon className="size-2.5" />
            </button>
          </div>
        ),
      )}
    </div>
  );
}

interface KanbanAttachButtonProps {
  readonly onFilesSelected: (files: File[]) => void;
  readonly disabled?: boolean;
  readonly label?: string;
}

export function KanbanAttachButton({
  onFilesSelected,
  disabled = false,
  label = "Images/files",
}: KanbanAttachButtonProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          const picked = Array.from(e.currentTarget.files ?? []);
          e.currentTarget.value = "";
          if (picked.length > 0) {
            onFilesSelected(picked);
          }
        }}
      />
      <button
        type="button"
        disabled={disabled}
        aria-label="Add images or files"
        onClick={() => inputRef.current?.click()}
        className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2 text-2xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
      >
        <PaperclipIcon className="size-3.5" />
        {label ? <span>{label}</span> : null}
      </button>
    </>
  );
}

/** Module-level attachment draft cache so pressing Esc on a thread modal preserves staged screenshots/files. */
const modalAttachmentDrafts = new Map<string, readonly KanbanStagedAttachment[]>();

export function getModalAttachmentDraft(threadKey: string): readonly KanbanStagedAttachment[] {
  return modalAttachmentDrafts.get(threadKey) ?? [];
}

export function setModalAttachmentDraft(
  threadKey: string,
  attachments: readonly KanbanStagedAttachment[],
): void {
  if (attachments.length === 0) {
    modalAttachmentDrafts.delete(threadKey);
  } else {
    modalAttachmentDrafts.set(threadKey, attachments);
  }
}

export function clearModalAttachmentDraft(threadKey: string): void {
  modalAttachmentDrafts.delete(threadKey);
}

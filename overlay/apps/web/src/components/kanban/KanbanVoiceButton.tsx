import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { RefObject } from "react";

import { useEnvironmentSpeechInput } from "~/speech/useEnvironmentSpeechInput";
import { ComposerSpeechControls } from "../chat/ComposerSpeechButton";

interface KanbanVoiceButtonProps {
  readonly environmentId: EnvironmentId;
  readonly projectId?: ProjectId | null | undefined;
  readonly projectName?: string | null | undefined;
  readonly ownerKey: string;
  readonly value: string;
  readonly textareaRef?: RefObject<HTMLTextAreaElement | null> | undefined;
  readonly onChange: (nextText: string) => void;
  readonly label?: string | null | undefined;
}

export function KanbanVoiceButton({
  environmentId,
  projectId,
  projectName,
  ownerKey,
  value,
  textareaRef,
  onChange,
  label,
}: KanbanVoiceButtonProps) {
  const speech = useEnvironmentSpeechInput({
    environmentId,
    projectId: projectId ?? null,
    projectName: projectName ?? null,
    ownerKey,
    offerSetup: true,
    inlineSetup: true,
    readsActivity: false,
    label: label ?? undefined,
    readDraft: () => {
      const el = textareaRef?.current;
      const start = el?.selectionStart ?? value.length;
      const end = el?.selectionEnd ?? value.length;
      return { text: value, selection: { start, end } };
    },
    commitDraft: (nextText, selection) => {
      onChange(nextText);
      const el = textareaRef?.current;
      if (el) {
        window.requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(selection.start, selection.end);
          el.style.height = "auto";
          el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
        });
      }
    },
  });

  if (!speech.available) return null;

  return (
    <ComposerSpeechControls
      size="compact"
      state={speech.state}
      disabled={speech.busyElsewhere}
      onStart={() => void speech.start()}
      onStop={() => void speech.stop()}
      onCancel={() => speech.cancel()}
      onSkipPostProcessing={() => speech.skipPostProcessing()}
      onPrewarm={speech.prewarm}
    />
  );
}

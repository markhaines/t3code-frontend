/* oxlint-disable t3code/no-untranslated-copy -- personal Chinese kanban fork */
import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import type { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { DEFAULT_SERVER_SETTINGS } from "@t3tools/contracts/settings";
import { createModelSelection, normalizeModelSlug } from "@t3tools/shared/model";
import { useMessages } from "gt-react";
import { CpuIcon } from "lucide-react";

import { useComposerDraftStore } from "~/composerDraftStore";
import { cn } from "~/lib/utils";
import { useMergedSettings } from "../../hooks/useSettings";
import { type AppModelOption, getAppModelOptionsForInstance } from "../../modelSelection";
import {
  deriveProviderInstanceEntries,
  isProviderInstancePickerReady,
} from "../../providerInstances";
import { environmentServerConfigsAtom } from "../../state/server";
import {
  ComposerEffortSection,
  describeComposerEffort,
  ModelPickerEffortScope,
} from "../chat/ComposerModelEffort";
import { ProviderModelPicker } from "../chat/ProviderModelPicker";
import type { TraitsSelectionInput } from "../chat/TraitsPicker";

const LAST_MODEL_STORAGE_KEY = "t3code:kanban:last-model:v1";

function readLastModelMap(): Record<string, ModelSelection> {
  try {
    const raw = localStorage.getItem(LAST_MODEL_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, ModelSelection>) : {};
  } catch {
    return {};
  }
}

export function loadLastKanbanModel(environmentId: EnvironmentId | null): ModelSelection | null {
  if (!environmentId) return null;
  const map = readLastModelMap();
  return map[environmentId] ?? null;
}

export function saveLastKanbanModel(
  environmentId: EnvironmentId | null,
  selection: ModelSelection | null,
): void {
  if (!environmentId || !selection) return;
  try {
    const map = readLastModelMap();
    map[environmentId] = selection;
    localStorage.setItem(LAST_MODEL_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

interface KanbanModelPickerProps {
  readonly environmentId: EnvironmentId | null;
  readonly value: ModelSelection | null;
  readonly onChange: (next: ModelSelection) => void;
  readonly placement?: "top" | "bottom";
  readonly compact?: boolean;
  readonly disabled?: boolean;
}

export function KanbanModelPicker({
  environmentId,
  value,
  onChange,
  compact = false,
  disabled = false,
}: KanbanModelPickerProps) {
  const messages = useMessages();
  const serverConfigs = useAtomValue(environmentServerConfigsAtom);
  const serverConfig = environmentId ? serverConfigs.get(environmentId) : undefined;
  const settings = useMergedSettings(serverConfig?.settings ?? DEFAULT_SERVER_SETTINGS);
  const providerInstanceEntries = deriveProviderInstanceEntries(serverConfig?.providers ?? []);

  const readyEntries = providerInstanceEntries.filter(
    (entry) => (isProviderInstancePickerReady(entry) || entry.enabled) && entry.models.length > 0,
  );
  const fallbackEntry = readyEntries[0] ?? providerInstanceEntries[0] ?? null;

  if (!fallbackEntry) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-muted/30 text-muted-foreground",
          compact ? "h-7 px-2 text-2xs" : "h-7.5 px-2.5 text-xs",
        )}
      >
        <CpuIcon className="size-3 shrink-0 opacity-70" />
        <span>{"Loading models…"}</span>
      </span>
    );
  }

  const effectiveSelection = value ?? loadLastKanbanModel(environmentId);
  const matchedEntry =
    (effectiveSelection
      ? providerInstanceEntries.find((entry) => entry.instanceId === effectiveSelection.instanceId)
      : null) ?? fallbackEntry;

  const activeInstanceId = matchedEntry.instanceId;
  const fallbackModelSlug =
    matchedEntry.models.find((m) => m.isDefault)?.slug ?? matchedEntry.models[0]?.slug ?? "";
  const rawModel =
    effectiveSelection && effectiveSelection.instanceId === activeInstanceId
      ? effectiveSelection.model
      : fallbackModelSlug;

  const modelOptionsByInstance = new Map<ProviderInstanceId, ReadonlyArray<AppModelOption>>();
  for (const entry of providerInstanceEntries) {
    modelOptionsByInstance.set(
      entry.instanceId,
      getAppModelOptionsForInstance(
        settings,
        entry,
        entry.instanceId === activeInstanceId ? rawModel : null,
        { keepHiddenSelection: true },
      ),
    );
  }

  const activeOptions = modelOptionsByInstance.get(activeInstanceId) ?? [];
  const activeModel = activeOptions.some((option) => option.slug === rawModel)
    ? rawModel
    : (normalizeModelSlug(rawModel, matchedEntry.driverKind) ?? rawModel);

  const activeModelOptions =
    effectiveSelection &&
    effectiveSelection.instanceId === activeInstanceId &&
    effectiveSelection.model === activeModel
      ? effectiveSelection.options
      : undefined;

  const traitsInput: TraitsSelectionInput = {
    provider: matchedEntry.driverKind,
    instanceId: activeInstanceId,
    model: activeModel,
    models: matchedEntry.models,
    modelOptions: activeModelOptions,
    onModelOptionsChange: (nextOptions) => {
      const next = createModelSelection(activeInstanceId, activeModel, nextOptions);
      saveLastKanbanModel(environmentId, next);
      onChange(next);
    },
  };

  const controlSize = compact ? "xs" : "sm";
  const effort = describeComposerEffort(traitsInput, settings.effortDisplay, controlSize, messages);

  return (
    <ModelPickerEffortScope traits={traitsInput} instanceEntries={providerInstanceEntries}>
      <ProviderModelPicker
        environmentId={environmentId}
        activeInstanceId={activeInstanceId}
        model={activeModel}
        lockedProvider={null}
        instanceEntries={providerInstanceEntries}
        modelOptionsByInstance={modelOptionsByInstance}
        size={controlSize}
        compact={false}
        popupAlign="start"
        disabled={disabled}
        triggerClassName={cn(
          "group/model-trigger min-w-0 rounded-lg border border-border/70 bg-muted/35 text-foreground transition-colors hover:border-border hover:bg-muted/65 data-popup-open:border-border data-popup-open:bg-muted/70",
          compact ? "h-7 px-2 text-xs!" : "h-7.5 px-2.5 text-xs!",
        )}
        triggerSuffix={effort.suffix}
        triggerDetail={effort.detail}
        effortSection={<ComposerEffortSection traits={traitsInput} />}
        onInstanceModelChange={(instanceId, nextModel) => {
          const preservedOptions =
            effectiveSelection &&
            effectiveSelection.instanceId === instanceId &&
            effectiveSelection.model === nextModel
              ? effectiveSelection.options
              : // The picker stores the effort chosen on another model's row here before picking it.
                useComposerDraftStore.getState().stickyOptionsByModelByProvider[instanceId]?.[
                  nextModel
                ];
          const next = createModelSelection(instanceId, nextModel, preservedOptions);
          saveLastKanbanModel(environmentId, next);
          onChange(next);
        }}
      />
    </ModelPickerEffortScope>
  );
}

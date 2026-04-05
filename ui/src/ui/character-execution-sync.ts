import { extractTextCached } from "./chat/message-extract.ts";
import {
  CHARACTER_CREW_ROLE_IDS,
  normalizeCharacterExecutionSettings,
  type CharacterCrewRoleId,
  type CharacterExecutionSettings,
  type CharacterExecutionStage,
  type UiSettings,
} from "./storage.ts";

type CharacterExecutionRuntime = {
  sessionKey: string;
  chatMessages: unknown[];
  chatToolMessages: unknown[];
  chatRunId: string | null;
  chatStream: string | null;
  chatSending: boolean;
  lastError: string | null;
  now?: number;
};

type CharacterExecutionSyncHost = {
  settings: UiSettings;
  sessionKey: string;
  chatMessages: unknown[];
  chatToolMessages: unknown[];
  chatRunId: string | null;
  chatStream: string | null;
  chatSending: boolean;
  lastError: string | null;
  applySettings: (next: UiSettings) => void;
};

type StructuredEventBase = {
  timestamp: number;
  order: number;
  note?: string;
};

type StructuredStageEvent = StructuredEventBase & {
  roleId: CharacterCrewRoleId;
  state: CharacterExecutionStage["state"];
};

type StructuredStatusEvent = StructuredEventBase & {
  status: NonNullable<CharacterExecutionSettings["status"]>;
};

type StructuredMemoryEvent = StructuredEventBase;

type StructuredExecutionTelemetry = {
  stageEvents: Partial<Record<CharacterCrewRoleId, StructuredStageEvent>>;
  statusEvent: StructuredStatusEvent | null;
  memoryEvent: StructuredMemoryEvent | null;
  latestSignal: string | null;
};

const STRUCTURED_STAGE_RE =
  /^\s*LOBSTER_STAGE\s+([a-z]+)\s+(pending|active|done|blocked)(?:\s*::\s*(.+))?\s*$/i;
const STRUCTURED_STATUS_RE =
  /^\s*LOBSTER_STATUS\s+(running|completed|blocked)(?:\s*::\s*(.+))?\s*$/i;
const STRUCTURED_MEMORY_RE = /^\s*LOBSTER_MEMORY(?:\s*::\s*(.+))?\s*$/i;

function getMessageRole(message: unknown): string {
  if (!message || typeof message !== "object") {
    return "";
  }
  const record = message as Record<string, unknown>;
  return typeof record.role === "string" ? record.role.trim().toLowerCase() : "";
}

function getMessageTimestamp(message: unknown): number | undefined {
  if (!message || typeof message !== "object") {
    return undefined;
  }
  const record = message as Record<string, unknown>;
  return typeof record.timestamp === "number" && Number.isFinite(record.timestamp)
    ? record.timestamp
    : undefined;
}

function truncateRuntimeSignal(value: string, max = 160): string {
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (!trimmed) {
    return "";
  }
  if (trimmed.length <= max) {
    return trimmed;
  }
  return `${trimmed.slice(0, max - 1).trimEnd()}...`;
}

function isCharacterCrewRoleId(value: string): value is CharacterCrewRoleId {
  return CHARACTER_CREW_ROLE_IDS.includes(value as CharacterCrewRoleId);
}

function buildStructuredStageSignal(event: StructuredStageEvent): string {
  const note = event.note?.trim();
  return note
    ? `${event.roleId} -> ${event.state}: ${truncateRuntimeSignal(note)}`
    : `${event.roleId} -> ${event.state}`;
}

function buildStructuredStatusSignal(event: StructuredStatusEvent): string {
  const note = event.note?.trim();
  return note ? `${event.status}: ${truncateRuntimeSignal(note)}` : event.status;
}

function buildStructuredMemorySignal(event: StructuredMemoryEvent): string {
  const note = event.note?.trim();
  return note ? `Memory candidate: ${truncateRuntimeSignal(note)}` : "Memory candidate recorded.";
}

function parseStructuredExecutionTelemetry(
  assistantMessages: unknown[],
  fallbackTimestamp: number,
): StructuredExecutionTelemetry {
  const telemetry: StructuredExecutionTelemetry = {
    stageEvents: {},
    statusEvent: null,
    memoryEvent: null,
    latestSignal: null,
  };
  let order = 0;

  for (const message of assistantMessages) {
    const text = extractTextCached(message) ?? "";
    if (!text.trim()) {
      continue;
    }
    const timestamp = getMessageTimestamp(message) ?? fallbackTimestamp;
    for (const line of text.split(/\r?\n/)) {
      const stageMatch = STRUCTURED_STAGE_RE.exec(line);
      if (stageMatch) {
        const roleId = stageMatch[1]?.trim().toLowerCase() ?? "";
        if (isCharacterCrewRoleId(roleId)) {
          const event: StructuredStageEvent = {
            roleId,
            state: stageMatch[2].trim().toLowerCase() as StructuredStageEvent["state"],
            note: stageMatch[3]?.trim() || undefined,
            timestamp,
            order: order++,
          };
          telemetry.stageEvents[roleId] = event;
          telemetry.latestSignal = buildStructuredStageSignal(event);
        }
        continue;
      }

      const statusMatch = STRUCTURED_STATUS_RE.exec(line);
      if (statusMatch) {
        const event: StructuredStatusEvent = {
          status: statusMatch[1].trim().toLowerCase() as StructuredStatusEvent["status"],
          note: statusMatch[2]?.trim() || undefined,
          timestamp,
          order: order++,
        };
        telemetry.statusEvent = event;
        telemetry.latestSignal = buildStructuredStatusSignal(event);
        continue;
      }

      const memoryMatch = STRUCTURED_MEMORY_RE.exec(line);
      if (memoryMatch) {
        const event: StructuredMemoryEvent = {
          note: memoryMatch[1]?.trim() || undefined,
          timestamp,
          order: order++,
        };
        telemetry.memoryEvent = event;
        telemetry.latestSignal = buildStructuredMemorySignal(event);
      }
    }
  }

  return telemetry;
}

function resolveCurrentProgressIndex(stages: CharacterExecutionStage[]): number {
  const blockedIndex = stages.findIndex((stage) => stage.state === "blocked");
  if (blockedIndex >= 0) {
    return blockedIndex;
  }
  const activeIndex = stages.findIndex((stage) => stage.state === "active");
  if (activeIndex >= 0) {
    return activeIndex;
  }
  const lastDoneIndex = stages.reduce(
    (best, stage, index) => (stage.state === "done" ? index : best),
    -1,
  );
  return Math.min(lastDoneIndex + 1, Math.max(stages.length - 1, 0));
}

function applyDerivedStageState(
  stage: CharacterExecutionStage,
  nextState: CharacterExecutionStage["state"],
  timestamp: number,
): CharacterExecutionStage {
  if (stage.state === nextState) {
    return stage;
  }
  return {
    ...stage,
    state: nextState,
    updatedAt: timestamp,
  };
}

function applyStructuredStageEvent(
  stage: CharacterExecutionStage,
  event: StructuredStageEvent | undefined,
): CharacterExecutionStage {
  if (!event) {
    return stage;
  }
  if ((stage.updatedAt ?? 0) > event.timestamp) {
    return stage;
  }
  const nextState = applyDerivedStageState(stage, event.state, event.timestamp);
  const note = event.note?.trim() ?? "";
  if (!note) {
    return nextState;
  }
  return {
    ...nextState,
    note,
    updatedAt: event.timestamp,
  };
}

function deriveCharacterExecutionFromStructuredTelemetry(params: {
  current: CharacterExecutionSettings;
  stages: CharacterExecutionStage[];
  telemetry: StructuredExecutionTelemetry;
  assistantTurnsObserved: number;
  busy: boolean;
  now: number;
}): {
  stages: CharacterExecutionStage[];
  status: NonNullable<CharacterExecutionSettings["status"]>;
} | null {
  const stageEvents = Object.values(params.telemetry.stageEvents);
  const hasStageEvents = stageEvents.length > 0;
  const statusEvent = params.telemetry.statusEvent;
  if (!hasStageEvents && !statusEvent) {
    return null;
  }

  const stageIndexByRole = new Map(params.stages.map((stage, index) => [stage.roleId, index]));
  const blockedEvent =
    stageEvents
      .filter((event): event is StructuredStageEvent => event.state === "blocked")
      .at(-1) ?? null;
  const activeEvent =
    stageEvents.filter((event): event is StructuredStageEvent => event.state === "active").at(-1) ??
    null;
  const highestDoneIndex = stageEvents.reduce((best, event) => {
    if (event.state !== "done") {
      return best;
    }
    return Math.max(best, stageIndexByRole.get(event.roleId) ?? -1);
  }, -1);
  const currentProgressIndex = resolveCurrentProgressIndex(params.stages);
  const blockedIndex =
    blockedEvent != null
      ? (stageIndexByRole.get(blockedEvent.roleId) ?? currentProgressIndex)
      : statusEvent?.status === "blocked"
        ? currentProgressIndex
        : -1;
  const activeIndex =
    blockedIndex >= 0
      ? -1
      : activeEvent != null
        ? (stageIndexByRole.get(activeEvent.roleId) ?? currentProgressIndex)
        : highestDoneIndex >= 0
          ? Math.min(highestDoneIndex + 1, Math.max(params.stages.length - 1, 0))
          : currentProgressIndex;
  const shouldComplete =
    statusEvent?.status === "completed" ||
    params.current.status === "completed" ||
    (!params.busy &&
      !hasStageEvents &&
      params.assistantTurnsObserved >= params.stages.length &&
      params.assistantTurnsObserved > 0);

  const nextStages = params.stages.map((stage, index) => {
    const event = params.telemetry.stageEvents[stage.roleId];
    let nextStage = stage;

    if (event) {
      nextStage = applyStructuredStageEvent(nextStage, event);
      return nextStage;
    }

    if (shouldComplete && (stage.updatedAt ?? 0) <= params.now) {
      return applyDerivedStageState(nextStage, "done", params.now);
    }

    if (blockedIndex >= 0 && (stage.updatedAt ?? 0) <= params.now) {
      if (index < blockedIndex) {
        return applyDerivedStageState(nextStage, "done", params.now);
      }
      if (index === blockedIndex) {
        return applyDerivedStageState(nextStage, "blocked", params.now);
      }
      return applyDerivedStageState(nextStage, "pending", params.now);
    }

    if (activeIndex >= 0 && (stage.updatedAt ?? 0) <= params.now) {
      if (index < activeIndex) {
        return applyDerivedStageState(nextStage, "done", params.now);
      }
      if (index === activeIndex) {
        return applyDerivedStageState(nextStage, "active", params.now);
      }
      return applyDerivedStageState(nextStage, "pending", params.now);
    }

    return nextStage;
  });

  const status =
    blockedIndex >= 0 || statusEvent?.status === "blocked"
      ? "blocked"
      : shouldComplete
        ? "completed"
        : statusEvent?.status === "running"
          ? "running"
          : nextStages.every((stage) => stage.state === "done")
            ? "completed"
            : nextStages.some((stage) => stage.state === "blocked")
              ? "blocked"
              : "running";

  return { stages: nextStages, status };
}

export function deriveCharacterExecutionFromRuntime(
  current: CharacterExecutionSettings | undefined,
  runtime: CharacterExecutionRuntime,
): CharacterExecutionSettings {
  const normalized = normalizeCharacterExecutionSettings(current);
  const targetSessionKey = normalized.sessionKey?.trim() ?? "";
  if (!targetSessionKey || targetSessionKey !== runtime.sessionKey.trim()) {
    return normalized;
  }

  const stages = normalized.stages ?? [];
  if (stages.length === 0) {
    return normalized;
  }

  const now = runtime.now ?? Date.now();
  const assistantMessages = runtime.chatMessages.filter(
    (message) => getMessageRole(message) === "assistant",
  );
  const assistantTurnsObserved = assistantMessages.length;
  const toolCallsObserved = runtime.chatToolMessages.length;
  const structuredTelemetry = parseStructuredExecutionTelemetry(assistantMessages, now);
  const latestAssistantMessage = assistantMessages[assistantMessages.length - 1];
  const latestAssistantText = latestAssistantMessage
    ? truncateRuntimeSignal(extractTextCached(latestAssistantMessage) ?? "")
    : "";
  const latestActivityAt = Math.max(
    normalized.lastActivityAt ?? 0,
    normalized.updatedAt ?? 0,
    ...runtime.chatMessages.map((message) => getMessageTimestamp(message) ?? 0),
    ...runtime.chatToolMessages.map((message) => getMessageTimestamp(message) ?? 0),
  );
  const busy = runtime.chatSending || Boolean(runtime.chatRunId) || runtime.chatStream !== null;
  const autoBlocked = Boolean(runtime.lastError?.trim());

  let status: CharacterExecutionSettings["status"] = normalized.status ?? "running";
  let nextStages = stages;

  if (autoBlocked) {
    const targetIndex = resolveCurrentProgressIndex(stages);
    nextStages = stages.map((stage, index) => {
      if (index < targetIndex) {
        return applyDerivedStageState(stage, "done", now);
      }
      if (index === targetIndex) {
        return applyDerivedStageState(stage, "blocked", now);
      }
      return applyDerivedStageState(stage, "pending", now);
    });
    status = "blocked";
  } else {
    const structured = deriveCharacterExecutionFromStructuredTelemetry({
      current: normalized,
      stages,
      telemetry: structuredTelemetry,
      assistantTurnsObserved,
      busy,
      now,
    });

    if (structured) {
      nextStages = structured.stages;
      status = structured.status;
    } else {
      const currentProgressIndex = resolveCurrentProgressIndex(stages);
      const derivedProgressIndex =
        assistantTurnsObserved <= 0
          ? 0
          : Math.min(assistantTurnsObserved, Math.max(stages.length - 1, 0));
      const progressIndex = Math.max(currentProgressIndex, derivedProgressIndex);
      const currentCompleted = normalized.status === "completed";
      const currentBlocked = normalized.status === "blocked";
      const shouldComplete =
        currentCompleted ||
        (!busy && assistantTurnsObserved >= stages.length && assistantTurnsObserved > 0);

      if (currentBlocked) {
        const blockedIndex = stages.findIndex((stage) => stage.state === "blocked");
        const targetIndex = blockedIndex >= 0 ? blockedIndex : progressIndex;
        nextStages = stages.map((stage, index) => {
          if (index < targetIndex) {
            return applyDerivedStageState(stage, "done", now);
          }
          if (index === targetIndex) {
            return applyDerivedStageState(stage, "blocked", now);
          }
          return applyDerivedStageState(stage, "pending", now);
        });
        status = "blocked";
      } else if (shouldComplete) {
        nextStages = stages.map((stage) => applyDerivedStageState(stage, "done", now));
        status = "completed";
      } else {
        nextStages = stages.map((stage, index) => {
          if (index < progressIndex) {
            return applyDerivedStageState(stage, "done", now);
          }
          if (index === progressIndex) {
            return applyDerivedStageState(stage, "active", now);
          }
          return applyDerivedStageState(stage, "pending", now);
        });
        status = "running";
      }
    }
  }

  const latestSignal = runtime.lastError?.trim()
    ? `Runtime error: ${truncateRuntimeSignal(runtime.lastError)}`
    : structuredTelemetry.latestSignal
      ? structuredTelemetry.latestSignal
      : busy
        ? toolCallsObserved > 0
          ? `Live turn running with ${toolCallsObserved} tool update${toolCallsObserved === 1 ? "" : "s"}.`
          : "Live turn running in the active session."
        : latestAssistantText
          ? latestAssistantText
          : toolCallsObserved > 0
            ? `${toolCallsObserved} tool update${toolCallsObserved === 1 ? "" : "s"} observed in the session.`
            : (normalized.latestSignal ?? "Awaiting the next live session signal.");

  return normalizeCharacterExecutionSettings({
    ...normalized,
    status,
    updatedAt: latestActivityAt > 0 ? latestActivityAt : now,
    ...(latestActivityAt > 0 ? { lastActivityAt: latestActivityAt } : {}),
    latestSignal,
    assistantTurnsObserved,
    toolCallsObserved,
    stages: nextStages,
  });
}

function executionSettingsEqual(
  left: CharacterExecutionSettings | undefined,
  right: CharacterExecutionSettings | undefined,
): boolean {
  return (
    JSON.stringify(normalizeCharacterExecutionSettings(left)) ===
    JSON.stringify(normalizeCharacterExecutionSettings(right))
  );
}

export function syncCharacterExecutionFromRuntime(host: CharacterExecutionSyncHost): boolean {
  const current = host.settings.characterExecution;
  const next = deriveCharacterExecutionFromRuntime(current, {
    sessionKey: host.sessionKey,
    chatMessages: host.chatMessages,
    chatToolMessages: host.chatToolMessages,
    chatRunId: host.chatRunId,
    chatStream: host.chatStream,
    chatSending: host.chatSending,
    lastError: host.lastError,
  });
  if (executionSettingsEqual(current, next)) {
    return false;
  }
  host.applySettings({
    ...host.settings,
    characterExecution: next,
  });
  return true;
}

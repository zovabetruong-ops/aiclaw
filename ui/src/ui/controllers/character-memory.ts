import type { GatewayBrowserClient } from "../gateway.ts";
import type { AgentFileEntry, AgentsFilesGetResult, AgentsFilesListResult } from "../types.ts";

export type CharacterMemoryShard = {
  name: string;
  path: string;
  size?: number;
  updatedAtMs?: number;
  content?: string;
};

export type CharacterMemoryEntry = {
  agentId: string;
  workspace: string | null;
  fileName: string | null;
  path: string | null;
  missing: boolean;
  size?: number;
  updatedAtMs?: number;
  content?: string;
  shards?: CharacterMemoryShard[];
  error?: string;
};

export type CharacterMemorySnapshot = {
  entries: Record<string, CharacterMemoryEntry>;
  loadedAt: number;
};

export type CharacterMemoryState = {
  client: GatewayBrowserClient | null;
  connected: boolean;
  characterMemoryLoading: boolean;
  characterMemoryError: string | null;
  characterMemorySnapshot: CharacterMemorySnapshot | null;
};

export type CharacterMemoryPromotionState = CharacterMemoryState & {
  agentFileSaving: boolean;
  lastError?: string | null;
};

function trimAgentId(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeCharacterMemoryAgentIds(agentIds: string[]): string[] {
  const seen = new Set<string>();
  const output: string[] = [];
  for (const agentId of agentIds) {
    const trimmed = trimAgentId(agentId);
    if (!trimmed || seen.has(trimmed)) {
      continue;
    }
    seen.add(trimmed);
    output.push(trimmed);
  }
  return output;
}

export function resolvePreferredMemoryFile(files: AgentFileEntry[]): AgentFileEntry | null {
  const readyPrimary = files.find((file) => file.name === "MEMORY.md" && !file.missing);
  if (readyPrimary) {
    return readyPrimary;
  }
  const readyAlt = files.find((file) => file.name === "memory.md" && !file.missing);
  if (readyAlt) {
    return readyAlt;
  }
  return files.find((file) => file.name === "MEMORY.md" || file.name === "memory.md") ?? null;
}

async function loadCharacterMemoryEntry(
  client: GatewayBrowserClient,
  agentId: string,
): Promise<CharacterMemoryEntry> {
  const list = await client.request<AgentsFilesListResult | null>("agents.files.list", { agentId });
  const preferredFile = resolvePreferredMemoryFile(list?.files ?? []);
  const shardFiles = (list?.files ?? [])
    .filter((file) => file.name.startsWith("memory/") && !file.missing)
    .slice(0, 3);
  const workspace = list?.workspace?.trim() || null;
  const [mainFileResult, shardResults] = await Promise.all([
    preferredFile && !preferredFile.missing
      ? client.request<AgentsFilesGetResult | null>("agents.files.get", {
          agentId,
          name: preferredFile.name,
        })
      : Promise.resolve(null),
    Promise.all(
      shardFiles.map(async (file) => {
        const result = await client.request<AgentsFilesGetResult | null>("agents.files.get", {
          agentId,
          name: file.name,
        });
        return result?.file ?? file;
      }),
    ),
  ]);
  const shards = shardResults.map((file) => ({
    name: file.name,
    path: file.path,
    ...(typeof file.size === "number" ? { size: file.size } : {}),
    ...(typeof file.updatedAtMs === "number" ? { updatedAtMs: file.updatedAtMs } : {}),
    ...(typeof file.content === "string" ? { content: file.content } : {}),
  }));
  const mainFile =
    mainFileResult?.file ?? (preferredFile && !preferredFile.missing ? preferredFile : null);
  const primaryFile = mainFile ?? shardResults[0] ?? preferredFile ?? null;
  if (!primaryFile) {
    return {
      agentId,
      workspace,
      fileName: "MEMORY.md",
      path: workspace ? `${workspace}/MEMORY.md` : null,
      missing: true,
    };
  }
  return {
    agentId,
    workspace: mainFileResult?.workspace?.trim() || workspace,
    fileName: primaryFile.name,
    path: primaryFile.path,
    missing: Boolean(primaryFile.missing) && shards.length === 0,
    ...(typeof primaryFile.size === "number" ? { size: primaryFile.size } : {}),
    ...(typeof primaryFile.updatedAtMs === "number"
      ? { updatedAtMs: primaryFile.updatedAtMs }
      : {}),
    ...(typeof primaryFile.content === "string" ? { content: primaryFile.content } : {}),
    ...(shards.length > 0 ? { shards } : {}),
  };
}

function normalizePromotionNote(note: string): string {
  return note.trim().replace(/\s+/g, " ");
}

function resolvePromotionTargetFileName(now = Date.now()): string {
  const date = new Date(now);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `memory/${year}-${month}-${day}.md`;
}

export function buildPromotedMemoryContent(
  baseContent: string,
  note: string,
  now = Date.now(),
): string {
  const normalizedNote = normalizePromotionNote(note);
  if (!normalizedNote) {
    return baseContent;
  }
  const date = new Date(now);
  const dateLabel = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
  const timeLabel = `${String(date.getHours()).padStart(2, "0")}:${String(
    date.getMinutes(),
  ).padStart(2, "0")}`;
  const entry = `- [${timeLabel}] ${normalizedNote}`;
  const trimmedBase = baseContent.replace(/\s+$/, "");
  if (!trimmedBase) {
    return `# Memory ${dateLabel}\n\n${entry}\n`;
  }
  return `${trimmedBase}\n\n${entry}\n`;
}

export async function loadCharacterMemory(
  state: CharacterMemoryState,
  agentIds: string[],
): Promise<void> {
  const targets = normalizeCharacterMemoryAgentIds(agentIds);
  if (targets.length === 0) {
    state.characterMemorySnapshot = {
      entries: {},
      loadedAt: Date.now(),
    };
    state.characterMemoryError = null;
    return;
  }
  if (!state.client || !state.connected || state.characterMemoryLoading) {
    return;
  }

  state.characterMemoryLoading = true;
  state.characterMemoryError = null;
  try {
    const results = await Promise.allSettled(
      targets.map((agentId) =>
        loadCharacterMemoryEntry(state.client as GatewayBrowserClient, agentId),
      ),
    );
    const entries: Record<string, CharacterMemoryEntry> = {};
    const errors: string[] = [];

    results.forEach((result, index) => {
      const agentId = targets[index] ?? "";
      if (result.status === "fulfilled") {
        entries[agentId] = result.value;
        return;
      }
      const detail = result.reason instanceof Error ? result.reason.message : String(result.reason);
      errors.push(`${agentId}: ${detail}`);
      entries[agentId] = {
        agentId,
        workspace: null,
        fileName: null,
        path: null,
        missing: true,
        error: detail,
      };
    });

    state.characterMemorySnapshot = {
      entries,
      loadedAt: Date.now(),
    };
    state.characterMemoryError =
      errors.length > 0
        ? `${errors.length} memory link${errors.length === 1 ? "" : "s"} degraded. ${errors[0]}`
        : null;
  } finally {
    state.characterMemoryLoading = false;
  }
}

export async function promoteCharacterMemoryNote(
  state: CharacterMemoryPromotionState,
  agentId: string,
  note: string,
): Promise<boolean> {
  const trimmedAgentId = trimAgentId(agentId);
  const normalizedNote = normalizePromotionNote(note);
  if (
    !state.client ||
    !state.connected ||
    state.agentFileSaving ||
    !trimmedAgentId ||
    !normalizedNote
  ) {
    return false;
  }

  state.agentFileSaving = true;
  state.characterMemoryError = null;
  try {
    const list = await state.client.request<AgentsFilesListResult | null>("agents.files.list", {
      agentId: trimmedAgentId,
    });
    const targetName = resolvePromotionTargetFileName();
    const existingTarget = (list?.files ?? []).find((file) => file.name === targetName) ?? null;

    let baseContent = "";
    if (existingTarget && !existingTarget.missing) {
      const existing = await state.client.request<AgentsFilesGetResult | null>("agents.files.get", {
        agentId: trimmedAgentId,
        name: targetName,
      });
      baseContent = existing?.file?.content ?? "";
    }

    const nextContent = buildPromotedMemoryContent(baseContent, normalizedNote);
    const saved = await state.client.request<{ workspace?: string; file?: AgentFileEntry } | null>(
      "agents.files.set",
      {
        agentId: trimmedAgentId,
        name: targetName,
        content: nextContent,
      },
    );
    const savedFile = saved?.file;
    const previousEntry = state.characterMemorySnapshot?.entries[trimmedAgentId];
    const targetWorkspace =
      saved?.workspace?.trim() || list?.workspace?.trim() || previousEntry?.workspace || null;
    const nextShard: CharacterMemoryShard = {
      name: savedFile?.name ?? targetName,
      path: savedFile?.path ?? (targetWorkspace ? `${targetWorkspace}/${targetName}` : targetName),
      ...(typeof savedFile?.size === "number" ? { size: savedFile.size } : {}),
      ...(typeof savedFile?.updatedAtMs === "number"
        ? { updatedAtMs: savedFile.updatedAtMs }
        : { updatedAtMs: Date.now() }),
      content: nextContent,
    };
    const previousShards = previousEntry?.shards ?? [];
    const nextShards = [
      nextShard,
      ...previousShards.filter((shard) => shard.name !== nextShard.name),
    ].slice(0, 3);
    const primaryFileName =
      previousEntry?.fileName && !previousEntry.fileName.startsWith("memory/")
        ? previousEntry.fileName
        : nextShard.name;
    const shouldUseSavedAsPrimary = primaryFileName === nextShard.name;
    state.characterMemorySnapshot = {
      entries: {
        ...state.characterMemorySnapshot?.entries,
        [trimmedAgentId]: {
          agentId: trimmedAgentId,
          workspace: targetWorkspace,
          fileName: shouldUseSavedAsPrimary ? nextShard.name : (previousEntry?.fileName ?? null),
          path: shouldUseSavedAsPrimary ? nextShard.path : (previousEntry?.path ?? null),
          missing: false,
          ...(shouldUseSavedAsPrimary && typeof nextShard.size === "number"
            ? { size: nextShard.size }
            : {}),
          ...(shouldUseSavedAsPrimary && typeof nextShard.updatedAtMs === "number"
            ? { updatedAtMs: nextShard.updatedAtMs }
            : previousEntry?.updatedAtMs
              ? { updatedAtMs: previousEntry.updatedAtMs }
              : {}),
          ...(shouldUseSavedAsPrimary
            ? { content: nextContent }
            : previousEntry?.content
              ? { content: previousEntry.content }
              : {}),
          shards: nextShards,
        },
      },
      loadedAt: Date.now(),
    };
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    state.characterMemoryError = `Promotion failed. ${message}`;
    if (Object.hasOwn(state, "lastError")) {
      state.lastError = message;
    }
    return false;
  } finally {
    state.agentFileSaving = false;
  }
}

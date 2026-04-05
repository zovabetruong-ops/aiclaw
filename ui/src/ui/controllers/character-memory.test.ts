import { describe, expect, it, vi } from "vitest";
import {
  buildPromotedMemoryContent,
  loadCharacterMemory,
  normalizeCharacterMemoryAgentIds,
  promoteCharacterMemoryNote,
  resolvePreferredMemoryFile,
  type CharacterMemoryState,
} from "./character-memory.ts";

function createState(): { state: CharacterMemoryState; request: ReturnType<typeof vi.fn> } {
  const request = vi.fn();
  const state: CharacterMemoryState = {
    client: {
      request,
    } as unknown as CharacterMemoryState["client"],
    connected: true,
    characterMemoryLoading: false,
    characterMemoryError: null,
    characterMemorySnapshot: null,
  };
  return { state, request };
}

describe("character memory controller", () => {
  it("deduplicates and trims requested agent ids", () => {
    expect(normalizeCharacterMemoryAgentIds([" captain ", "", "captain", "scout"])).toEqual([
      "captain",
      "scout",
    ]);
  });

  it("prefers MEMORY.md over memory.md when both are available", () => {
    expect(
      resolvePreferredMemoryFile([
        { name: "memory.md", path: "/w/memory.md", missing: false },
        { name: "MEMORY.md", path: "/w/MEMORY.md", missing: false },
      ]),
    ).toMatchObject({
      name: "MEMORY.md",
      path: "/w/MEMORY.md",
    });
  });

  it("loads memory files for the requested agents", async () => {
    const { state, request } = createState();
    request.mockImplementation(
      async (method: string, params: { agentId: string; name?: string }) => {
        if (method === "agents.files.list") {
          return {
            agentId: params.agentId,
            workspace: `/workspace/${params.agentId}`,
            files: [
              {
                name: "MEMORY.md",
                path: `/workspace/${params.agentId}/MEMORY.md`,
                missing: false,
                size: 48,
                updatedAtMs: 250,
              },
              {
                name: "memory/2026-04-05.md",
                path: `/workspace/${params.agentId}/memory/2026-04-05.md`,
                missing: false,
                size: 64,
                updatedAtMs: 300,
              },
            ],
          };
        }
        if (method === "agents.files.get") {
          return {
            agentId: params.agentId,
            workspace: `/workspace/${params.agentId}`,
            file: {
              name: params.name,
              path: `/workspace/${params.agentId}/${params.name}`,
              missing: false,
              size: 48,
              updatedAtMs: 250,
              content:
                params.name === "MEMORY.md"
                  ? `# Memory\n- ${params.agentId} keeps handoffs stable`
                  : `# Memory 2026-04-05\n- ${params.agentId} promoted a stable shard`,
            },
          };
        }
        return null;
      },
    );

    await loadCharacterMemory(state, [" captain ", "captain", "scout"]);

    expect(request).toHaveBeenCalledTimes(6);
    expect(state.characterMemorySnapshot?.entries.captain).toMatchObject({
      agentId: "captain",
      fileName: "MEMORY.md",
      workspace: "/workspace/captain",
    });
    expect(state.characterMemorySnapshot?.entries.captain?.shards?.[0]).toMatchObject({
      name: "memory/2026-04-05.md",
    });
    expect(state.characterMemorySnapshot?.entries.scout?.content).toContain(
      "scout keeps handoffs stable",
    );
    expect(state.characterMemoryError).toBeNull();
    expect(state.characterMemoryLoading).toBe(false);
  });

  it("keeps successful entries when one agent memory fetch fails", async () => {
    const { state, request } = createState();
    request.mockImplementation(
      async (method: string, params: { agentId: string; name?: string }) => {
        if (params.agentId === "broken") {
          throw new Error("gateway offline");
        }
        if (method === "agents.files.list") {
          return {
            agentId: params.agentId,
            workspace: `/workspace/${params.agentId}`,
            files: [
              {
                name: "memory/2026-04-05.md",
                path: `/workspace/${params.agentId}/memory/2026-04-05.md`,
                missing: false,
              },
            ],
          };
        }
        return {
          agentId: params.agentId,
          workspace: `/workspace/${params.agentId}`,
          file: {
            name: params.name,
            path: `/workspace/${params.agentId}/${params.name}`,
            missing: false,
            content: "- durable note",
          },
        };
      },
    );

    await loadCharacterMemory(state, ["captain", "broken"]);

    expect(state.characterMemorySnapshot?.entries.captain?.content).toContain("durable note");
    expect(state.characterMemorySnapshot?.entries.captain?.shards?.[0]?.name).toBe(
      "memory/2026-04-05.md",
    );
    expect(state.characterMemorySnapshot?.entries.broken).toMatchObject({
      agentId: "broken",
      missing: true,
      error: "gateway offline",
    });
    expect(state.characterMemoryError).toContain("broken: gateway offline");
  });

  it("builds a new shared memory file when promoting into an empty nest", () => {
    expect(
      buildPromotedMemoryContent("", "Archive the stable mission summary", 1_744_000_000_000),
    ).toContain("Archive the stable mission summary");
  });

  it("promotes a mission note into shared memory and updates the snapshot", async () => {
    const { state, request } = createState();
    const promotionState = {
      ...state,
      agentFileSaving: false,
      lastError: null,
    };
    request.mockImplementation(
      async (method: string, params: { agentId: string; name?: string }) => {
        if (method === "agents.files.list") {
          return {
            agentId: params.agentId,
            workspace: `/workspace/${params.agentId}`,
            files: [
              {
                name: "MEMORY.md",
                path: `/workspace/${params.agentId}/MEMORY.md`,
                missing: false,
              },
            ],
          };
        }
        if (method === "agents.files.get") {
          return {
            agentId: params.agentId,
            workspace: `/workspace/${params.agentId}`,
            file: {
              name: params.name,
              path: `/workspace/${params.agentId}/${params.name}`,
              missing: false,
              content: "# Memory 2026-04-05\n\n- [10:00] Existing note",
            },
          };
        }
        if (method === "agents.files.set") {
          return {
            agentId: params.agentId,
            workspace: `/workspace/${params.agentId}`,
            file: {
              name: params.name,
              path: `/workspace/${params.agentId}/${params.name}`,
              missing: false,
              updatedAtMs: 500,
              size: 88,
            },
          };
        }
        return null;
      },
    );

    const ok = await promoteCharacterMemoryNote(
      promotionState,
      "captain",
      "Promote the verified delivery contract into Nest memory",
    );

    expect(ok).toBe(true);
    expect(request).toHaveBeenCalledWith(
      "agents.files.set",
      expect.objectContaining({
        agentId: "captain",
        name: expect.stringMatching(/^memory\/\d{4}-\d{2}-\d{2}\.md$/),
      }),
    );
    expect(promotionState.characterMemorySnapshot?.entries.captain?.shards?.[0]?.content).toContain(
      "Promote the verified delivery contract into Nest memory",
    );
    expect(promotionState.agentFileSaving).toBe(false);
  });
});

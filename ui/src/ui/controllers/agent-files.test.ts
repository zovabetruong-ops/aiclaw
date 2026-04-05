import { describe, expect, it, vi } from "vitest";
import {
  loadAgentFiles,
  openAgentFileInAgentsPanel,
  type AgentFilesNavigationState,
} from "./agent-files.ts";

function createState(): {
  state: AgentFilesNavigationState;
  request: ReturnType<typeof vi.fn>;
  setTab: ReturnType<typeof vi.fn>;
} {
  const request = vi.fn();
  const setTab = vi.fn();
  const state: AgentFilesNavigationState = {
    client: {
      request,
    } as unknown as AgentFilesNavigationState["client"],
    connected: true,
    agentFilesLoading: false,
    agentFilesError: null,
    agentFilesList: null,
    agentFileContents: {},
    agentFileDrafts: {},
    agentFileActive: null,
    agentFileSaving: false,
    agentsSelectedId: null,
    agentsPanel: "overview",
    setTab,
  };
  return { state, request, setTab };
}

describe("agent files controller", () => {
  it("opens a workspace file through the agents files panel", async () => {
    const { state, request, setTab } = createState();
    request.mockImplementation(
      async (method: string, params: { agentId: string; name?: string }) => {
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
        if (method === "agents.files.get") {
          return {
            agentId: params.agentId,
            workspace: `/workspace/${params.agentId}`,
            file: {
              name: params.name,
              path: `/workspace/${params.agentId}/${params.name}`,
              missing: false,
              content: "# Memory 2026-04-05\n- Stable shard opened from the character shell.",
            },
          };
        }
        return null;
      },
    );

    await openAgentFileInAgentsPanel(state, "captain", "memory/2026-04-05.md");

    expect(state.agentsSelectedId).toBe("captain");
    expect(state.agentsPanel).toBe("files");
    expect(state.agentFileActive).toBe("memory/2026-04-05.md");
    expect(setTab).toHaveBeenCalledWith("agents");
    expect(request).toHaveBeenCalledTimes(2);
    expect(state.agentFileContents["memory/2026-04-05.md"]).toContain(
      "Stable shard opened from the character shell.",
    );
  });

  it("ignores empty navigation requests", async () => {
    const { state, request, setTab } = createState();

    await openAgentFileInAgentsPanel(state, "  ", "  ");

    expect(setTab).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    expect(state.agentsSelectedId).toBeNull();
    expect(state.agentsPanel).toBe("overview");
  });

  it("loads files without clearing the active file when it still exists", async () => {
    const { state, request } = createState();
    state.agentFileActive = "memory/2026-04-05.md";
    request.mockResolvedValue({
      agentId: "captain",
      workspace: "/workspace/captain",
      files: [
        {
          name: "memory/2026-04-05.md",
          path: "/workspace/captain/memory/2026-04-05.md",
          missing: false,
        },
      ],
    });

    await loadAgentFiles(state, "captain");

    expect(state.agentFileActive).toBe("memory/2026-04-05.md");
  });
});

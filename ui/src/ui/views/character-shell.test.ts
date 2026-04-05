/* @vitest-environment jsdom */

import { render } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CharacterShellProps } from "./character-shell.ts";
import { renderCharacterShell } from "./character-shell.ts";

const dialogRestores: Array<() => void> = [];

function createProps(overrides: Partial<CharacterShellProps> = {}): CharacterShellProps {
  return {
    connected: true,
    hello: null,
    assistantName: "Captain",
    assistantAgentId: "main",
    lastError: null,
    agentsList: {
      defaultId: "main",
      mainKey: "agent:main:main",
      scope: "global",
      agents: [
        { id: "main", name: "Captain", workspace: "/workspace/main" },
        { id: "scout", name: "Scout", workspace: "/workspace/scout" },
      ],
    } as CharacterShellProps["agentsList"],
    agentIdentityById: {
      main: { agentId: "main", name: "Captain", avatar: "" },
      scout: { agentId: "scout", name: "Scout", avatar: "" },
    } as unknown as CharacterShellProps["agentIdentityById"],
    channelsSnapshot: null,
    presenceEntries: [],
    nodes: [],
    sessionsResult: null,
    cronJobs: [],
    cronStatus: null,
    skillsReport: null,
    dreamingStatus: null,
    characterMemoryLoading: false,
    characterMemoryError: null,
    characterMemorySnapshot: {
      loadedAt: Date.now(),
      entries: {
        main: {
          agentId: "main",
          workspace: "/workspace/main",
          fileName: "MEMORY.md",
          path: "/workspace/main/MEMORY.md",
          missing: false,
          content: "# Memory\n- Captain keeps the nest stable.",
          shards: [
            {
              name: "memory/2026-04-05.md",
              path: "/workspace/main/memory/2026-04-05.md",
              updatedAtMs: 1_744_000_000_000,
              content: "# Memory 2026-04-05\n- Stable nest summary for verified delivery.",
            },
          ],
        },
        scout: {
          agentId: "scout",
          workspace: "/workspace/scout",
          fileName: "MEMORY.md",
          path: "/workspace/scout/MEMORY.md",
          missing: false,
          content: "# Memory\n- Planner lane prefers short handoffs.",
          shards: [
            {
              name: "memory/2026-04-06.md",
              path: "/workspace/scout/memory/2026-04-06.md",
              updatedAtMs: 1_744_000_100_000,
              content: "# Memory 2026-04-06\n- Planner kept the route stable and ready for review.",
            },
          ],
        },
      },
    },
    attentionItems: [],
    chatSending: false,
    configSaving: false,
    agentFileSaving: false,
    execApprovalBusy: false,
    crewAssignments: {
      planner: { agentId: "scout" },
    },
    workspaceSettings: {},
    missionSettings: {},
    executionSettings: {},
    onNavigate: () => undefined,
    onRefresh: () => undefined,
    onCrewAssign: () => undefined,
    onCrewEdit: () => undefined,
    onCrewReset: () => undefined,
    onWorkspaceEdit: () => undefined,
    onWorkspaceCapabilitiesChange: () => undefined,
    onWorkspaceFlowMove: () => undefined,
    onWorkspaceFlowReset: () => undefined,
    onMissionEdit: () => undefined,
    onMissionLeadRoleChange: () => undefined,
    onMissionDispatch: () => undefined,
    onPromoteMemory: () => undefined,
    onOpenMemoryFile: () => undefined,
    onExecutionAdvance: () => undefined,
    onExecutionStageStateChange: () => undefined,
    onExecutionStageNoteChange: () => undefined,
    onExecutionOpenChat: () => undefined,
    onExecutionClear: () => undefined,
    onOpenCrewSession: () => undefined,
    ...overrides,
  };
}

describe("renderCharacterShell memory browser", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
    while (dialogRestores.length > 0) {
      dialogRestores.pop()?.();
    }
  });

  it("opens a shard dialog and routes source-file navigation", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const onOpenMemoryFile = vi.fn();

    installDialogMethod("showModal", function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    });
    installDialogMethod("close", function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    });

    render(
      renderCharacterShell(
        createProps({
          onOpenMemoryFile,
        }),
      ),
      container,
    );
    await Promise.resolve();

    container
      .querySelector<HTMLButtonElement>(
        '[data-test-id="character-memory-shard-main-memory-2026-04-05-md"]',
      )
      ?.click();

    expect(
      container
        .querySelector<HTMLDialogElement>(
          "#character-shell-memory-dialog-main-memory-2026-04-05-md",
        )
        ?.hasAttribute("open"),
    ).toBe(true);
    expect(container.textContent).toContain("Stable nest summary for verified delivery.");

    container
      .querySelector<HTMLButtonElement>(
        '[data-test-id="character-memory-open-source-main-memory-2026-04-05-md"]',
      )
      ?.click();

    expect(onOpenMemoryFile).toHaveBeenCalledTimes(1);
    expect(onOpenMemoryFile).toHaveBeenCalledWith("main", "memory/2026-04-05.md");
  });

  it("renders personal shard cards with crew lane context", async () => {
    const container = document.createElement("div");
    document.body.append(container);

    render(renderCharacterShell(createProps()), container);
    await Promise.resolve();

    const plannerShard = container.querySelector<HTMLElement>(
      '[data-test-id="character-memory-shard-scout-memory-2026-04-06-md"]',
    );

    expect(plannerShard?.textContent).toContain("Personal");
    expect(plannerShard?.textContent).toContain("Planner lane");
    expect(plannerShard?.textContent).toContain("Scout");
  });
});

function installDialogMethod(
  name: "showModal" | "close",
  value: (this: HTMLDialogElement) => void,
) {
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & Record<string, unknown>;
  const original = Object.getOwnPropertyDescriptor(proto, name);
  Object.defineProperty(proto, name, {
    configurable: true,
    writable: true,
    value,
  });
  dialogRestores.push(() => {
    if (original) {
      Object.defineProperty(proto, name, original);
      return;
    }
    delete proto[name];
  });
}

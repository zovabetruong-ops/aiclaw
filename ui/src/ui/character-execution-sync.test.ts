import { describe, expect, it, vi } from "vitest";
import {
  deriveCharacterExecutionFromRuntime,
  syncCharacterExecutionFromRuntime,
} from "./character-execution-sync.ts";
import type { UiSettings } from "./storage.ts";

function createSettings(): UiSettings {
  return {
    gatewayUrl: "wss://gateway.example",
    token: "",
    sessionKey: "agent:planner:main",
    lastActiveSessionKey: "agent:planner:main",
    theme: "claw",
    themeMode: "system",
    chatFocusMode: false,
    chatShowThinking: true,
    chatShowToolCalls: true,
    splitRatio: 0.6,
    navCollapsed: false,
    navWidth: 220,
    navGroupsCollapsed: {},
    borderRadius: 50,
    characterExecution: {
      missionTitle: "Ship the lobster execution deck",
      sessionKey: "agent:planner:main",
      leadRole: "planner",
      leadAgentId: "planner-agent",
      status: "running",
      startedAt: 100,
      updatedAt: 100,
      stages: [
        { roleId: "planner", state: "active", updatedAt: 100 },
        { roleId: "scout", state: "pending", updatedAt: 100 },
        { roleId: "forge", state: "pending", updatedAt: 100 },
      ],
    },
  };
}

describe("deriveCharacterExecutionFromRuntime", () => {
  it("prefers structured telemetry markers over turn-count heuristics", () => {
    const next = deriveCharacterExecutionFromRuntime(createSettings().characterExecution, {
      sessionKey: "agent:planner:main",
      chatMessages: [
        {
          role: "assistant",
          timestamp: 140,
          content: [
            {
              type: "text",
              text: [
                "Mission update",
                "LOBSTER_STAGE planner done :: Mission framing complete",
                "LOBSTER_STAGE scout done :: External context collected",
                "LOBSTER_STAGE forge active :: Building the UI shell now",
              ].join("\n"),
            },
          ],
        },
      ],
      chatToolMessages: [],
      chatRunId: "run-1",
      chatStream: "",
      chatSending: true,
      lastError: null,
      now: 150,
    });

    expect(next.status).toBe("running");
    expect(next.latestSignal).toBe("forge -> active: Building the UI shell now");
    expect(next.stages).toMatchObject([
      {
        roleId: "planner",
        state: "done",
        note: "Mission framing complete",
      },
      {
        roleId: "scout",
        state: "done",
        note: "External context collected",
      },
      {
        roleId: "forge",
        state: "active",
        note: "Building the UI shell now",
      },
    ]);
  });

  it("advances progress from observed assistant turns", () => {
    const next = deriveCharacterExecutionFromRuntime(createSettings().characterExecution, {
      sessionKey: "agent:planner:main",
      chatMessages: [
        {
          role: "user",
          timestamp: 110,
          content: [{ type: "text", text: "dispatch" }],
        },
        {
          role: "assistant",
          timestamp: 140,
          content: [{ type: "text", text: "Planner stage complete. Handing off to Scout." }],
        },
      ],
      chatToolMessages: [{ role: "toolResult", timestamp: 135, text: "tool ran" }],
      chatRunId: null,
      chatStream: null,
      chatSending: false,
      lastError: null,
      now: 150,
    });

    expect(next.status).toBe("running");
    expect(next.assistantTurnsObserved).toBe(1);
    expect(next.toolCallsObserved).toBe(1);
    expect(next.lastActivityAt).toBe(140);
    expect(next.latestSignal).toBe("Planner stage complete. Handing off to Scout.");
    expect(next.stages).toMatchObject([
      { roleId: "planner", state: "done" },
      { roleId: "scout", state: "active" },
      { roleId: "forge", state: "pending" },
    ]);
  });

  it("completes the run once assistant turns cover the whole chain and runtime is idle", () => {
    const next = deriveCharacterExecutionFromRuntime(createSettings().characterExecution, {
      sessionKey: "agent:planner:main",
      chatMessages: [
        {
          role: "assistant",
          timestamp: 140,
          content: [{ type: "text", text: "Planner done." }],
        },
        {
          role: "assistant",
          timestamp: 180,
          content: [{ type: "text", text: "Scout done." }],
        },
        {
          role: "assistant",
          timestamp: 220,
          content: [{ type: "text", text: "Forge done with verification summary." }],
        },
      ],
      chatToolMessages: [],
      chatRunId: null,
      chatStream: null,
      chatSending: false,
      lastError: null,
      now: 230,
    });

    expect(next.status).toBe("completed");
    expect(next.stages?.every((stage) => stage.state === "done")).toBe(true);
    expect(next.assistantTurnsObserved).toBe(3);
    expect(next.lastActivityAt).toBe(220);
  });

  it("respects structured status and memory markers", () => {
    const next = deriveCharacterExecutionFromRuntime(createSettings().characterExecution, {
      sessionKey: "agent:planner:main",
      chatMessages: [
        {
          role: "assistant",
          timestamp: 210,
          content: [
            {
              type: "text",
              text: [
                "Verification update",
                "LOBSTER_STAGE planner done :: Mission split is stable",
                "LOBSTER_STAGE scout done :: Context sweep complete",
                "LOBSTER_STAGE forge done :: Patch is ready",
                "LOBSTER_STATUS completed :: Verification passed and delivery is ready",
                "LOBSTER_MEMORY :: Save the stage telemetry contract for future missions",
              ].join("\n"),
            },
          ],
        },
      ],
      chatToolMessages: [],
      chatRunId: null,
      chatStream: null,
      chatSending: false,
      lastError: null,
      now: 230,
    });

    expect(next.status).toBe("completed");
    expect(next.latestSignal).toBe(
      "Memory candidate: Save the stage telemetry contract for future missions",
    );
    expect(next.stages?.every((stage) => stage.state === "done")).toBe(true);
  });

  it("blocks the active stage when runtime reports an error", () => {
    const next = deriveCharacterExecutionFromRuntime(createSettings().characterExecution, {
      sessionKey: "agent:planner:main",
      chatMessages: [],
      chatToolMessages: [],
      chatRunId: "run-1",
      chatStream: "",
      chatSending: true,
      lastError: "Gateway timeout while waiting for approval",
      now: 250,
    });

    expect(next.status).toBe("blocked");
    expect(next.latestSignal).toContain("Runtime error:");
    expect(next.stages).toMatchObject([
      { roleId: "planner", state: "blocked" },
      { roleId: "scout", state: "pending" },
      { roleId: "forge", state: "pending" },
    ]);
  });
});

describe("syncCharacterExecutionFromRuntime", () => {
  it("applies derived execution state only when the live session matches", () => {
    const settings = createSettings();
    const applySettings = vi.fn();

    const changed = syncCharacterExecutionFromRuntime({
      settings,
      sessionKey: "agent:other:main",
      chatMessages: [],
      chatToolMessages: [],
      chatRunId: null,
      chatStream: null,
      chatSending: false,
      lastError: null,
      applySettings,
    });

    expect(changed).toBe(false);
    expect(applySettings).not.toHaveBeenCalled();
  });
});

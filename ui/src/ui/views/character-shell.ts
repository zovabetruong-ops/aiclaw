import { html, nothing } from "lit";
import { t } from "../../i18n/index.ts";
import { extractMemoryHighlights, summarizeMemoryContent } from "../character-memory.ts";
import type {
  CharacterMemoryShard,
  CharacterMemorySnapshot,
} from "../controllers/character-memory.ts";
import type { DreamingStatus } from "../controllers/dreaming.ts";
import { formatDurationHuman, formatRelativeTimestamp } from "../format.ts";
import type { GatewayHelloOk } from "../gateway.ts";
import { icons } from "../icons.ts";
import type { Tab } from "../navigation.ts";
import { resolveAgentIdFromSessionKey } from "../session-key.ts";
import { DEFAULT_CHARACTER_COLLABORATION_FLOW } from "../storage.ts";
import type {
  CharacterExecutionStage,
  CharacterExecutionSettings,
  CharacterExecutionStageState,
  CharacterMissionLeadRole,
  CharacterMissionSettings,
  CharacterWorkspaceSettings,
  CharacterCrewRoleId,
  CharacterCrewSettings,
} from "../storage.ts";
import type {
  AgentIdentityResult,
  AgentsListResult,
  AttentionItem,
  ChannelsStatusSnapshot,
  CronJob,
  CronStatus,
  GatewayAgentRow,
  PresenceEntry,
  SessionsListResult,
  SkillStatusEntry,
  SkillStatusReport,
} from "../types.ts";

type ShellIcon = keyof typeof icons;
type CrewTone = "active" | "ready" | "warning";
type CrewSeal = {
  label: string;
  className: string;
};

type CrewCard = {
  id: CharacterCrewRoleId;
  label: string;
  summary: string;
  tone: CrewTone;
  status: string;
  detail: string;
  targetTab: Tab;
  icon: ShellIcon;
  boundName: string | null;
  boundAgentId: string | null;
  boundWorkspace: string | null;
  boundModel: string | null;
  explicitAgentId: string;
  explicitSpecialty: string;
  explicitMission: string;
  explicitRoleKit: string[];
  suggestedName: string | null;
  isPinned: boolean;
};

type MemoryShardBrowserEntry = {
  key: string;
  dialogId: string;
  agentId: string;
  agentName: string;
  scopeLabel: string;
  laneLabel: string;
  fileName: string;
  path: string;
  workspace: string | null;
  updatedLabel: string;
  preview: string;
  highlights: string[];
  content: string;
};

export type CharacterShellProps = {
  connected: boolean;
  hello: GatewayHelloOk | null;
  assistantName: string;
  assistantAgentId: string | null;
  lastError: string | null;
  agentsList: AgentsListResult | null;
  agentIdentityById: Record<string, AgentIdentityResult>;
  channelsSnapshot: ChannelsStatusSnapshot | null;
  presenceEntries: PresenceEntry[];
  nodes: Array<Record<string, unknown>>;
  sessionsResult: SessionsListResult | null;
  cronJobs: CronJob[];
  cronStatus: CronStatus | null;
  skillsReport: SkillStatusReport | null;
  dreamingStatus: DreamingStatus | null;
  characterMemoryLoading: boolean;
  characterMemoryError: string | null;
  characterMemorySnapshot: CharacterMemorySnapshot | null;
  attentionItems: AttentionItem[];
  chatSending: boolean;
  configSaving: boolean;
  agentFileSaving: boolean;
  execApprovalBusy: boolean;
  crewAssignments: CharacterCrewSettings;
  workspaceSettings: CharacterWorkspaceSettings;
  missionSettings: CharacterMissionSettings;
  executionSettings: CharacterExecutionSettings;
  onNavigate: (tab: Tab) => void;
  onRefresh: () => void;
  onCrewAssign: (roleId: CharacterCrewRoleId, agentId: string) => void;
  onCrewEdit: (
    roleId: CharacterCrewRoleId,
    field: "specialty" | "mission" | "roleKit",
    value: string,
  ) => void;
  onCrewReset: (roleId: CharacterCrewRoleId) => void;
  onWorkspaceEdit: (
    field: "objective" | "sharedMemoryPolicy" | "handoffProtocol",
    value: string,
  ) => void;
  onWorkspaceCapabilitiesChange: (value: string) => void;
  onWorkspaceFlowMove: (roleId: CharacterCrewRoleId, direction: "up" | "down") => void;
  onWorkspaceFlowReset: () => void;
  onMissionEdit: (field: "brief" | "successCriteria", value: string) => void;
  onMissionLeadRoleChange: (value: CharacterMissionLeadRole) => void;
  onMissionDispatch: (mode: "draft" | "send") => void;
  onPromoteMemory: (agentId: string, note: string) => void;
  onOpenMemoryFile: (agentId: string, name: string) => void;
  onExecutionAdvance: () => void;
  onExecutionStageStateChange: (
    roleId: CharacterCrewRoleId,
    state: Exclude<CharacterExecutionStageState, "pending">,
  ) => void;
  onExecutionStageNoteChange: (roleId: CharacterCrewRoleId, value: string) => void;
  onExecutionOpenChat: () => void;
  onExecutionClear: () => void;
  onOpenCrewSession: (sessionKey: string) => void;
};

const SHARED_CAPABILITIES: Array<{ label: string; icon: ShellIcon; targetTab: Tab }> = [
  { label: "Memory core", icon: "brain", targetTab: "dreams" },
  { label: "Session routing", icon: "messageSquare", targetTab: "sessions" },
  { label: "World channels", icon: "link", targetTab: "channels" },
  { label: "Wake scheduler", icon: "loader", targetTab: "cron" },
];

const CREW_TEMPLATES: Array<{
  id: CharacterCrewRoleId;
  label: string;
  summary: string;
  targetTab: Tab;
  icon: ShellIcon;
}> = [
  {
    id: "planner",
    label: "Planner",
    summary: "Breaks the user prompt into missions, branches, and priorities.",
    targetTab: "sessions",
    icon: "brain",
  },
  {
    id: "archivist",
    label: "Archivist",
    summary: "Maintains personal memory and the shared workspace memory pool.",
    targetTab: "dreams",
    icon: "book",
  },
  {
    id: "scout",
    label: "Scout",
    summary: "Reads signals from channels, presence beacons, and paired nodes.",
    targetTab: "channels",
    icon: "link",
  },
  {
    id: "forge",
    label: "Forge",
    summary: "Builds replies, writes files, and mounts MCP skills as tools.",
    targetTab: "skills",
    icon: "zap",
  },
  {
    id: "verifier",
    label: "Verifier",
    summary: "Tracks risk, approvals, and execution quality before delivery.",
    targetTab: "nodes",
    icon: "check",
  },
];

const CREW_LABELS = Object.fromEntries(
  CREW_TEMPLATES.map((template) => [template.id, template.label]),
) as Record<CharacterCrewRoleId, string>;

const CREW_ROLE_KIT_DEFAULTS: Record<CharacterCrewRoleId, string[]> = {
  planner: ["Mission splitting", "Priority routing", "Branch planning"],
  archivist: ["Memory grooming", "Recall distillation", "Promotion review"],
  scout: ["Signal sweep", "Source scouting", "World lane reading"],
  forge: ["File changes", "Tool orchestration", "MCP execution"],
  verifier: ["Risk review", "Approval checks", "Delivery validation"],
};

function hasMissingSkillRequirements(skill: SkillStatusEntry): boolean {
  return Object.values(skill.missing).some((value) => Array.isArray(value) && value.length > 0);
}

function flattenChannelAccounts(snapshot: ChannelsStatusSnapshot | null) {
  return Object.values(snapshot?.channelAccounts ?? {}).flat();
}

function findAgentById(agentsList: AgentsListResult | null, agentId: string | null | undefined) {
  const trimmed = agentId?.trim();
  if (!trimmed) {
    return null;
  }
  return agentsList?.agents.find((entry) => entry.id === trimmed) ?? null;
}

function resolveAgentName(
  agent: GatewayAgentRow | null | undefined,
  identities: Record<string, AgentIdentityResult>,
): string | null {
  if (!agent) {
    return null;
  }
  const identity = identities[agent.id];
  return identity?.name?.trim() || agent.identity?.name?.trim() || agent.name?.trim() || agent.id;
}

function resolveToneClass(tone: CrewTone) {
  if (tone === "active") {
    return "character-shell__badge--active";
  }
  if (tone === "warning") {
    return "character-shell__badge--warning";
  }
  return "character-shell__badge--ready";
}

function resolveExecutionStatusLabel(status: CharacterExecutionSettings["status"]) {
  if (status === "completed") {
    return "Completed";
  }
  if (status === "blocked") {
    return "Blocked";
  }
  return "Running";
}

function resolveExecutionStatusClass(status: CharacterExecutionSettings["status"]) {
  if (status === "completed") {
    return "character-shell__execution-status--completed";
  }
  if (status === "blocked") {
    return "character-shell__execution-status--blocked";
  }
  return "character-shell__execution-status--running";
}

function resolveExecutionStageLabel(state: CharacterExecutionStageState) {
  if (state === "active") {
    return "Active";
  }
  if (state === "done") {
    return "Done";
  }
  if (state === "blocked") {
    return "Blocked";
  }
  return "Pending";
}

function resolveExecutionStageClass(state: CharacterExecutionStageState) {
  if (state === "active") {
    return "character-shell__execution-stage--active";
  }
  if (state === "done") {
    return "character-shell__execution-stage--done";
  }
  if (state === "blocked") {
    return "character-shell__execution-stage--blocked";
  }
  return "character-shell__execution-stage--pending";
}

function resolveExecutionStageIcon(state: CharacterExecutionStageState) {
  if (state === "active") {
    return icons.loader;
  }
  if (state === "done") {
    return icons.check;
  }
  if (state === "blocked") {
    return icons.x;
  }
  return icons.circle;
}

function buildCrewDialogId(roleId: CharacterCrewRoleId) {
  return `character-shell-crew-dialog-${roleId}`;
}

function slugifyCharacterShellToken(value: string): string {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || "item";
}

function buildMemoryShardDialogId(agentId: string, fileName: string) {
  return `character-shell-memory-dialog-${slugifyCharacterShellToken(agentId)}-${slugifyCharacterShellToken(fileName)}`;
}

function openCharacterShellDialog(dialogId: string) {
  const dialog = document.getElementById(dialogId);
  if (dialog instanceof HTMLDialogElement && !dialog.open) {
    dialog.showModal();
  }
}

function buildMemoryShardBrowserEntries(params: {
  agentId: string;
  agentName: string;
  scopeLabel: string;
  laneLabel: string;
  workspace: string | null;
  shards: CharacterMemoryShard[];
}): MemoryShardBrowserEntry[] {
  return params.shards.map((shard) => {
    const content = shard.content?.trim() ?? "";
    const preview = content ? summarizeMemoryContent(content, 180) : "";
    const highlights = content ? extractMemoryHighlights(content, 3) : [];
    const key = `${slugifyCharacterShellToken(params.agentId)}-${slugifyCharacterShellToken(shard.name)}`;
    return {
      key,
      dialogId: buildMemoryShardDialogId(params.agentId, shard.name),
      agentId: params.agentId,
      agentName: params.agentName,
      scopeLabel: params.scopeLabel,
      laneLabel: params.laneLabel,
      fileName: shard.name,
      path: shard.path,
      workspace: params.workspace,
      updatedLabel: shard.updatedAtMs ? formatRelativeTimestamp(shard.updatedAtMs) : "Pending sync",
      preview,
      highlights,
      content,
    };
  });
}

function normalizeInlineText(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function collectMissionMemoryHighlights(
  props: CharacterShellProps,
  latestSessionLabel: string,
): string[] {
  const output: string[] = [];
  const seen = new Set<string>();

  const push = (value: string | null | undefined) => {
    const normalized = normalizeInlineText(value);
    if (!normalized) {
      return;
    }
    const key = normalized.toLowerCase();
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    output.push(normalized);
  };

  push(props.executionSettings.latestSignal);
  for (const stage of props.executionSettings.stages ?? []) {
    push(stage.note);
    if (output.length >= 4) {
      return output;
    }
  }
  push(latestSessionLabel);
  return output;
}

function resolveCrewConfidence(state: CharacterExecutionStageState | null | undefined) {
  if (state === "done") {
    return "High";
  }
  if (state === "active") {
    return "Medium";
  }
  if (state === "blocked") {
    return "Low";
  }
  return "Queued";
}

function resolveCrewSeals(params: {
  crew: CrewCard;
  stage: CharacterExecutionStage | null;
  lastError: string | null;
  execApprovalBusy: boolean;
  blockedSkills: number;
}): CrewSeal[] {
  const seals: CrewSeal[] = [];
  const signal = `${params.lastError ?? ""} ${params.stage?.note ?? ""}`.toLowerCase();

  if (params.execApprovalBusy && params.crew.id === "verifier") {
    seals.push({
      label: "approval required",
      className: "character-shell__seal--warning",
    });
  }
  if (
    params.stage?.state === "blocked" ||
    signal.includes("policy denied") ||
    signal.includes("blocked")
  ) {
    seals.push({
      label: "policy denied",
      className: "character-shell__seal--danger",
    });
  }
  if (signal.includes("sandbox") || signal.includes("read-only") || signal.includes("readonly")) {
    seals.push({
      label: "sandbox",
      className: "character-shell__seal--warning",
    });
  }
  if (
    signal.includes("elevated") ||
    signal.includes("approval") ||
    (params.crew.id === "forge" && params.blockedSkills > 0)
  ) {
    seals.push({
      label: "elevated only",
      className: "character-shell__seal--warning",
    });
  }

  return seals.slice(0, 3);
}

function resolveCollaborationFlow(
  workspaceSettings: CharacterWorkspaceSettings,
): CharacterCrewRoleId[] {
  const baseFlow = workspaceSettings.collaborationFlow?.length
    ? workspaceSettings.collaborationFlow
    : [...DEFAULT_CHARACTER_COLLABORATION_FLOW];
  const seen = new Set<CharacterCrewRoleId>(baseFlow);
  const missing = CREW_TEMPLATES.map((entry) => entry.id).filter((roleId) => !seen.has(roleId));
  return [...baseFlow, ...missing];
}

function resolveMissionLeadRole(
  missionSettings: CharacterMissionSettings,
  workspaceSettings: CharacterWorkspaceSettings,
): CharacterCrewRoleId {
  if (missionSettings.leadRole && missionSettings.leadRole !== "auto") {
    return missionSettings.leadRole;
  }
  return resolveCollaborationFlow(workspaceSettings)[0] ?? "planner";
}

function resolveCurrentWorkLabel(props: CharacterShellProps, activeSessions: number) {
  if (props.execApprovalBusy) {
    return "Approval queue in motion";
  }
  if (props.agentFileSaving) {
    return "Writing agent files";
  }
  if (props.configSaving) {
    return "Syncing config";
  }
  if (props.chatSending) {
    return "Running a live turn";
  }
  if (activeSessions > 0) {
    return `${activeSessions} active branch${activeSessions === 1 ? "" : "es"}`;
  }
  return "Dock is calm";
}

function resolveNextWake(
  cronJobs: CronJob[],
  cronStatus: CronStatus | null,
  dreamingStatus: DreamingStatus | null,
) {
  const candidates = [
    cronStatus?.nextWakeAtMs,
    dreamingStatus?.nextRunAtMs,
    ...cronJobs.map((job) => job.state?.nextRunAtMs),
  ].filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (candidates.length === 0) {
    return null;
  }
  return Math.min(...candidates);
}

function buildCrewCards(
  props: CharacterShellProps,
  supportAgents: GatewayAgentRow[],
  activeSessions: number,
  liveChannels: number,
  enabledSkills: SkillStatusEntry[],
): CrewCard[] {
  return CREW_TEMPLATES.map((template, index) => {
    const roleConfig = props.crewAssignments[template.id];
    const explicitAgentId = roleConfig?.agentId?.trim() ?? "";
    const explicitSpecialty = roleConfig?.specialty?.trim() ?? "";
    const explicitMission = roleConfig?.mission?.trim() ?? "";
    const explicitRoleKit =
      roleConfig?.roleKit?.filter((entry) => entry.trim()).map((entry) => entry.trim()) ?? [];
    const explicitAgent = findAgentById(props.agentsList, explicitAgentId);
    const suggestedAgent = supportAgents[index] ?? null;
    const boundAgent = explicitAgent ?? suggestedAgent;
    const boundName = resolveAgentName(boundAgent, props.agentIdentityById);
    const boundWorkspace = boundAgent?.workspace?.trim() || null;
    const boundModel = boundAgent?.model?.primary?.trim() || null;
    const suggestedName =
      explicitAgent == null ? resolveAgentName(suggestedAgent, props.agentIdentityById) : null;

    let tone: CrewTone = "ready";
    let status = "Ready";
    let detail = template.summary;

    if (template.id === "planner") {
      if (activeSessions > 0 || props.cronStatus?.enabled) {
        tone = "active";
        status = explicitAgent ? "Pinned" : "Coordinating";
        detail =
          activeSessions > 0
            ? `${activeSessions} live branch${activeSessions === 1 ? "" : "es"} in motion`
            : "Cron wakeups are feeding the mission queue";
      } else {
        detail = "Standing by for a user-issued mission";
      }
    }

    if (template.id === "archivist") {
      if (props.dreamingStatus?.enabled) {
        tone = "active";
        status = explicitAgent ? "Pinned" : "Consolidating";
        detail = `${props.dreamingStatus.shortTermCount} short-term memories, ${props.dreamingStatus.promotedToday} promoted today`;
      } else {
        detail = "Shared memory is available, dreaming is currently off";
      }
    }

    if (template.id === "scout") {
      if (liveChannels > 0 || props.presenceEntries.length > 0 || props.nodes.length > 0) {
        tone = "active";
        status = explicitAgent ? "Pinned" : "Monitoring";
        detail = `${liveChannels} live channel link${liveChannels === 1 ? "" : "s"}, ${props.presenceEntries.length} beacon${props.presenceEntries.length === 1 ? "" : "s"}`;
      } else {
        detail = "No live world signals detected yet";
      }
    }

    if (template.id === "forge") {
      if (props.chatSending || props.configSaving || props.agentFileSaving) {
        tone = "active";
        status = explicitAgent ? "Pinned" : "Crafting";
        detail = resolveCurrentWorkLabel(props, activeSessions);
      } else if (enabledSkills.length > 0) {
        detail = `${enabledSkills.length} MCP skill${enabledSkills.length === 1 ? "" : "s"} equipped`;
      } else {
        detail = "Base chassis only, no MCP skills equipped yet";
      }
    }

    if (template.id === "verifier") {
      if (props.lastError || props.attentionItems.length > 0 || props.execApprovalBusy) {
        tone = "warning";
        status = explicitAgent ? "Pinned" : "Review";
        detail = props.lastError || props.attentionItems[0]?.title || "Approvals need attention";
      } else {
        detail = "No active alerts in the command loop";
      }
    }

    if (explicitAgent) {
      status = "Pinned";
    }
    if (explicitMission) {
      detail = explicitMission;
    }

    return {
      id: template.id,
      label: template.label,
      summary: template.summary,
      tone,
      status,
      detail,
      targetTab: template.targetTab,
      icon: template.icon,
      boundName,
      boundAgentId: boundAgent?.id ?? null,
      boundWorkspace,
      boundModel,
      explicitAgentId,
      explicitSpecialty,
      explicitMission,
      explicitRoleKit,
      suggestedName,
      isPinned: Boolean(explicitAgent),
    };
  });
}

export function renderCharacterShell(props: CharacterShellProps) {
  const snapshot = (props.hello?.snapshot as { uptimeMs?: number } | null) ?? null;
  const uptime =
    typeof snapshot?.uptimeMs === "number"
      ? formatDurationHuman(snapshot.uptimeMs)
      : t("common.na");
  const mainAgentId =
    props.assistantAgentId ||
    props.agentsList?.defaultId ||
    props.agentsList?.agents[0]?.id ||
    null;
  const mainAgent =
    props.agentsList?.agents.find((entry) => entry.id === mainAgentId) ??
    props.agentsList?.agents[0] ??
    null;
  const mainAgentName =
    props.assistantName.trim() ||
    resolveAgentName(mainAgent, props.agentIdentityById) ||
    "Main Lobster";
  const supportAgents =
    props.agentsList?.agents.filter((entry) => entry.id !== (mainAgent?.id ?? mainAgentId)) ?? [];
  const channelAccounts = flattenChannelAccounts(props.channelsSnapshot);
  const liveChannels = channelAccounts.filter(
    (entry) => entry.connected || entry.running || entry.linked,
  ).length;
  const sessionRows = props.sessionsResult?.sessions ?? [];
  const activeSessions = sessionRows.filter(
    (entry) =>
      entry.status === "running" ||
      (typeof entry.updatedAt === "number" && Date.now() - entry.updatedAt < 15 * 60 * 1000),
  ).length;
  const latestSession =
    sessionRows.toSorted((left, right) => (right.updatedAt ?? 0) - (left.updatedAt ?? 0)).at(0) ??
    null;
  const skills = props.skillsReport?.skills ?? [];
  const enabledSkills = skills.filter((skill) => !skill.disabled);
  const readySkills = enabledSkills.filter(
    (skill) => !skill.blockedByAllowlist && !hasMissingSkillRequirements(skill),
  );
  const blockedSkills = skills.filter((skill) => skill.blockedByAllowlist);
  const missingSkills = enabledSkills.filter((skill) => hasMissingSkillRequirements(skill));
  const nextWakeAt = resolveNextWake(props.cronJobs, props.cronStatus, props.dreamingStatus);
  const crewCards = buildCrewCards(
    props,
    supportAgents,
    activeSessions,
    liveChannels,
    enabledSkills,
  );
  const channelLabels = props.channelsSnapshot?.channelMeta?.length
    ? props.channelsSnapshot.channelMeta.map((entry) => entry.label)
    : Object.values(props.channelsSnapshot?.channelLabels ?? {});
  const dockLinks = liveChannels + props.presenceEntries.length + props.nodes.length;
  const registryCount = props.agentsList?.agents.length ?? 0;
  const workLabel = resolveCurrentWorkLabel(props, activeSessions);
  const assignedCrewCount = crewCards.filter((crew) => crew.isPinned).length;
  const workspaceFlow = resolveCollaborationFlow(props.workspaceSettings);
  const flowCards = workspaceFlow
    .map((roleId) => crewCards.find((entry) => entry.id === roleId))
    .filter((entry): entry is CrewCard => Boolean(entry));
  const crewCardByRole = Object.fromEntries(crewCards.map((crew) => [crew.id, crew])) as Record<
    CharacterCrewRoleId,
    CrewCard
  >;
  const workspaceObjective = props.workspaceSettings.objective ?? "";
  const sharedMemoryPolicy = props.workspaceSettings.sharedMemoryPolicy ?? "";
  const sharedCapabilitiesText = (props.workspaceSettings.sharedCapabilities ?? []).join("\n");
  const handoffProtocol = props.workspaceSettings.handoffProtocol ?? "";
  const declaredSharedArmory = props.workspaceSettings.sharedCapabilities ?? [];
  const liveSharedArmory = readySkills.slice(0, 10).map((skill) => skill.name);
  const missionBrief = props.missionSettings.brief ?? "";
  const missionSuccessCriteria = props.missionSettings.successCriteria ?? "";
  const missionLeadRole = resolveMissionLeadRole(props.missionSettings, props.workspaceSettings);
  const leadCrew = flowCards.find((crew) => crew.id === missionLeadRole) ?? flowCards[0] ?? null;
  const missionDispatchTarget =
    leadCrew && leadCrew.isPinned && leadCrew.boundName ? leadCrew.boundName : mainAgentName;
  const roleKitCards = flowCards.map((crew) => ({
    crew,
    roleKit:
      crew.explicitRoleKit.length > 0 ? crew.explicitRoleKit : CREW_ROLE_KIT_DEFAULTS[crew.id],
    uniqueKit: crew.explicitSpecialty,
  }));
  const crewSessionSummaries = crewCards.map((crew) => {
    const effectiveAgentId = crew.explicitAgentId || crew.boundAgentId || "";
    const sessions = effectiveAgentId
      ? sessionRows
          .filter((session) => resolveAgentIdFromSessionKey(session.key) === effectiveAgentId)
          .toSorted((left, right) => (right.updatedAt ?? 0) - (left.updatedAt ?? 0))
      : [];
    const activeCrewSessions = sessions.filter(
      (session) =>
        session.status === "running" ||
        (typeof session.updatedAt === "number" && Date.now() - session.updatedAt < 15 * 60 * 1000),
    );
    return {
      crew,
      sessions,
      activeCrewSessions,
      latestSession: sessions[0] ?? null,
    };
  });
  const crewSessionSummaryByRole = Object.fromEntries(
    crewSessionSummaries.map((summary) => [summary.crew.id, summary]),
  ) as Record<CharacterCrewRoleId, (typeof crewSessionSummaries)[number]>;
  const executionStages = props.executionSettings.stages ?? [];
  const executionStatus = props.executionSettings.status ?? "running";
  const executionLeadRole = props.executionSettings.leadRole ?? missionLeadRole;
  const executionLeadCrew = crewCardByRole[executionLeadRole] ?? null;
  const executionMissionTitle = props.executionSettings.missionTitle?.trim() ?? "";
  const executionHasRun = Boolean(executionMissionTitle || executionStages.length > 0);
  const executionActiveStage =
    executionStages.find((stage) => stage.state === "blocked") ??
    executionStages.find((stage) => stage.state === "active") ??
    executionStages.find((stage) => stage.state === "pending") ??
    executionStages[executionStages.length - 1] ??
    null;
  const executionActiveCrew = executionActiveStage
    ? (crewCardByRole[executionActiveStage.roleId] ?? null)
    : null;
  const executionStageCount = executionStages.length;
  const executionCompletedCount = executionStages.filter((stage) => stage.state === "done").length;
  const executionUpdatedLabel = props.executionSettings.updatedAt
    ? formatRelativeTimestamp(props.executionSettings.updatedAt)
    : null;
  const executionLastActivityLabel = props.executionSettings.lastActivityAt
    ? formatRelativeTimestamp(props.executionSettings.lastActivityAt)
    : null;
  const executionStartedLabel = props.executionSettings.startedAt
    ? formatRelativeTimestamp(props.executionSettings.startedAt)
    : null;
  const executionSuccessCriteria = props.executionSettings.successCriteria?.trim() ?? "";
  const executionLatestSignal = props.executionSettings.latestSignal?.trim() ?? "";
  const executionAssistantTurns = props.executionSettings.assistantTurnsObserved ?? 0;
  const executionToolCalls = props.executionSettings.toolCallsObserved ?? 0;
  const executionSession =
    props.executionSettings.sessionKey?.trim() != null
      ? (sessionRows.find(
          (session) => session.key === props.executionSettings.sessionKey?.trim(),
        ) ?? null)
      : null;
  const latestSessionLabel =
    executionSession?.displayName ||
    executionSession?.label ||
    executionSession?.subject ||
    latestSession?.displayName ||
    latestSession?.label ||
    latestSession?.subject ||
    latestSession?.key ||
    "";
  const memoryEntries = props.characterMemorySnapshot?.entries ?? {};
  const sharedMemoryEntry =
    (mainAgentId ? (memoryEntries[mainAgentId] ?? null) : null) ||
    Object.values(memoryEntries)[0] ||
    null;
  const sharedMemoryHighlights = sharedMemoryEntry?.content
    ? extractMemoryHighlights(sharedMemoryEntry.content, 3)
    : [];
  const sharedMemoryShards = buildMemoryShardBrowserEntries({
    agentId: sharedMemoryEntry?.agentId ?? mainAgentId ?? "",
    agentName: mainAgentName,
    scopeLabel: "Shared",
    laneLabel: "Nest shared lane",
    workspace: sharedMemoryEntry?.workspace ?? mainAgent?.workspace ?? null,
    shards: sharedMemoryEntry?.shards ?? [],
  });
  const sharedMemoryInsightCount = sharedMemoryEntry?.content
    ? extractMemoryHighlights(sharedMemoryEntry.content, 12).length
    : 0;
  const sharedMemoryPreview = sharedMemoryEntry?.content
    ? summarizeMemoryContent(sharedMemoryEntry.content, 240)
    : "";
  const sharedMemoryUpdatedLabel = sharedMemoryEntry?.updatedAtMs
    ? formatRelativeTimestamp(sharedMemoryEntry.updatedAtMs)
    : null;
  const missionMemoryHighlights = collectMissionMemoryHighlights(props, latestSessionLabel).slice(
    0,
    4,
  );
  const missionStageNotesCount = executionStages.filter((stage) => stage.note?.trim()).length;
  const nestPromotionAgentId = sharedMemoryEntry?.agentId || mainAgentId || "";
  const missionPrimaryCue = missionMemoryHighlights[0] ?? "";
  const executionStageCue = executionActiveStage?.note?.trim() ?? "";
  const crewMemoryCards = flowCards.map((crew) => {
    const memoryAgentId = crew.explicitAgentId || crew.boundAgentId || mainAgentId || "";
    const entry = memoryAgentId ? (memoryEntries[memoryAgentId] ?? null) : null;
    const roleStageNote =
      executionStages.find((stage) => stage.roleId === crew.id)?.note?.trim() ?? "";
    const promotionNote = roleStageNote || crew.explicitMission || crew.explicitSpecialty || "";
    return {
      crew,
      memoryAgentId,
      entry,
      memoryPreview: entry?.content ? summarizeMemoryContent(entry.content, 180) : "",
      memoryHighlights: entry?.content ? extractMemoryHighlights(entry.content, 2) : [],
      memoryShards: buildMemoryShardBrowserEntries({
        agentId: memoryAgentId,
        agentName: crew.boundName || mainAgentName,
        scopeLabel: "Personal",
        laneLabel: `${crew.label} lane`,
        workspace: entry?.workspace ?? null,
        shards: entry?.shards ?? [],
      }),
      memoryInsightCount: entry?.content ? extractMemoryHighlights(entry.content, 8).length : 0,
      memoryUpdatedLabel: entry?.updatedAtMs ? formatRelativeTimestamp(entry.updatedAtMs) : null,
      usingCaptainFallback: !crew.explicitAgentId && !crew.boundAgentId && Boolean(mainAgentId),
      promotionNote,
    };
  });
  const crewMemoryByRole = Object.fromEntries(
    crewMemoryCards.map((entry) => [entry.crew.id, entry]),
  ) as Record<CharacterCrewRoleId, (typeof crewMemoryCards)[number]>;
  const memoryShardDialogEntries = Array.from(
    new Map(
      [sharedMemoryShards, ...crewMemoryCards.map((entry) => entry.memoryShards)]
        .flat()
        .map((entry) => [entry.key, entry]),
    ).values(),
  );
  const openCrewDetailDialog = (roleId: CharacterCrewRoleId) =>
    openCharacterShellDialog(buildCrewDialogId(roleId));
  const openMemoryShardDialog = (entry: MemoryShardBrowserEntry) =>
    openCharacterShellDialog(entry.dialogId);
  const renderMemoryShardCard = (entry: MemoryShardBrowserEntry) => html`
    <button
      type="button"
      class="character-shell__memory-shard character-shell__memory-shard--button"
      data-test-id=${`character-memory-shard-${entry.key}`}
      @click=${() => openMemoryShardDialog(entry)}
    >
      <span class="character-shell__memory-shard-meta">
        <span class="character-shell__tag character-shell__memory-shard-tag"
          >${entry.scopeLabel}</span
        >
        <span>${entry.updatedLabel}</span>
      </span>
      <strong>${entry.fileName}</strong>
      <span>${entry.laneLabel} · ${entry.agentName}</span>
      <p class="character-shell__memory-shard-preview">
        ${entry.preview ||
        "No shard preview synced yet. Open the shard to inspect the source file."}
      </p>
    </button>
  `;

  return html`
    <section class="character-shell">
      <div class="character-shell__hero-grid">
        <article class="card character-shell__stage-card">
          <div class="character-shell__stage-grid">
            <div class="character-shell__figure">
              <button
                type="button"
                class="btn primary character-shell__memory-trigger"
                @click=${() => props.onNavigate("dreams")}
              >
                ${icons.brain}
                <span>Open memory core</span>
              </button>
              ${crewCards.slice(0, 4).map(
                (crew, index) => html`
                  <button
                    type="button"
                    class="character-shell__orbit-badge character-shell__orbit-badge--${index + 1}"
                    title=${`Open ${crew.label} detail`}
                    @click=${() => openCrewDetailDialog(crew.id)}
                  >
                    <span class="character-shell__orbit-icon">${icons.lobster}</span>
                    <span class="character-shell__orbit-text">${crew.label}</span>
                  </button>
                `,
              )}
              <div class="character-shell__figure-core">${icons.lobster}</div>
              <div class="character-shell__figure-caption">
                <span>Captain shell</span>
                <span
                  >${registryCount > 0
                    ? `${registryCount} registered agents`
                    : "Prototype roster"}</span
                >
              </div>
            </div>

            <div class="character-shell__stage-copy">
              <div class="character-shell__eyebrow">Primary lobster</div>
              <h2 class="character-shell__title">${mainAgentName}</h2>
              <div class="character-shell__meta-row">
                <span
                  class="character-shell__badge ${props.connected
                    ? "character-shell__badge--active"
                    : "character-shell__badge--warning"}"
                  >${props.connected ? t("common.online") : t("common.offline")}</span
                >
                ${mainAgentId
                  ? html`<span class="character-shell__badge character-shell__badge--ready"
                      >${mainAgentId}</span
                    >`
                  : nothing}
                ${props.hello?.server?.version
                  ? html`<span class="character-shell__badge character-shell__badge--ready"
                      >v${props.hello.server.version}</span
                    >`
                  : nothing}
              </div>
              <p class="character-shell__lede">
                A game-like control shell for OpenClaw: click the head to open memory, keep MCP
                skills on the flank as equipment, and coordinate smaller lobster agents as a visible
                crew.
              </p>

              <div class="character-shell__stats">
                <div class="character-shell__stat">
                  <div class="character-shell__stat-value">${registryCount || 1}</div>
                  <div class="character-shell__stat-label">Roster</div>
                </div>
                <div class="character-shell__stat">
                  <div class="character-shell__stat-value">${readySkills.length}</div>
                  <div class="character-shell__stat-label">Equipped skills</div>
                </div>
                <div class="character-shell__stat">
                  <div class="character-shell__stat-value">${assignedCrewCount}</div>
                  <div class="character-shell__stat-label">Pinned crew</div>
                </div>
                <div class="character-shell__stat">
                  <div class="character-shell__stat-value">${dockLinks}</div>
                  <div class="character-shell__stat-label">Dock links</div>
                </div>
              </div>

              <div class="character-shell__signal-list">
                <div class="character-shell__signal">
                  <span class="character-shell__signal-label">Memory state</span>
                  <strong>
                    ${props.dreamingStatus?.enabled
                      ? `${props.dreamingStatus.mode.toUpperCase()} · ${props.dreamingStatus.shortTermCount} short-term`
                      : "Manual only"}
                  </strong>
                </div>
                <div class="character-shell__signal">
                  <span class="character-shell__signal-label">Current work</span>
                  <strong>${workLabel}</strong>
                </div>
                <div class="character-shell__signal">
                  <span class="character-shell__signal-label">Gateway uptime</span>
                  <strong>${uptime}</strong>
                </div>
              </div>

              ${props.lastError
                ? html`<div class="character-shell__alert">${props.lastError}</div>`
                : nothing}

              <div class="character-shell__actions">
                <button type="button" class="btn primary" @click=${() => props.onNavigate("chat")}>
                  ${icons.messageSquare}
                  <span>Open bridge</span>
                </button>
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click=${() => props.onNavigate("agents")}
                >
                  ${icons.folder}
                  <span>Crew registry</span>
                </button>
                <button type="button" class="btn btn--ghost" @click=${() => props.onRefresh()}>
                  ${icons.refresh}
                  <span>${t("common.refresh")}</span>
                </button>
              </div>
            </div>
          </div>
        </article>

        <article class="card character-shell__loadout-card">
          <div class="card-title">Loadout Rack</div>
          <div class="card-sub">
            Shared chassis first, MCP skills second. This is where the lobster wears capability.
          </div>

          <div class="character-shell__socket-section">
            <div class="character-shell__section-label">Shared chassis</div>
            <div class="character-shell__pill-grid">
              ${SHARED_CAPABILITIES.map(
                (item) => html`
                  <button
                    type="button"
                    class="character-shell__pill"
                    @click=${() => props.onNavigate(item.targetTab)}
                  >
                    <span class="character-shell__pill-icon">${icons[item.icon]}</span>
                    <span>${item.label}</span>
                  </button>
                `,
              )}
            </div>
          </div>

          <div class="character-shell__socket-section">
            <div class="character-shell__section-label">Equipped MCP skills</div>
            ${readySkills.length > 0
              ? html`
                  <div class="character-shell__pill-grid">
                    ${readySkills.slice(0, 8).map(
                      (skill) => html`
                        <button
                          type="button"
                          class="character-shell__pill character-shell__pill--skill"
                          @click=${() => props.onNavigate("skills")}
                        >
                          <span class="character-shell__pill-icon">${icons.zap}</span>
                          <span>${skill.name}</span>
                        </button>
                      `,
                    )}
                  </div>
                `
              : html`<div class="character-shell__empty">
                  No MCP skills are mounted yet. The chassis is alive, but still lightly equipped.
                </div>`}
          </div>

          <div class="character-shell__summary-grid">
            <div class="character-shell__summary-card">
              <strong>${enabledSkills.length}</strong>
              <span>Mounted</span>
            </div>
            <div class="character-shell__summary-card">
              <strong>${missingSkills.length}</strong>
              <span>Needs setup</span>
            </div>
            <div class="character-shell__summary-card">
              <strong>${blockedSkills.length}</strong>
              <span>Blocked</span>
            </div>
          </div>

          <div class="character-shell__loadout-footer">
            <button type="button" class="btn btn--ghost" @click=${() => props.onNavigate("skills")}>
              ${icons.zap}
              <span>Open skills bay</span>
            </button>
            <button type="button" class="btn btn--ghost" @click=${() => props.onNavigate("dreams")}>
              ${icons.book}
              <span>Open memory system</span>
            </button>
          </div>
        </article>
      </div>

      <article class="card character-shell__armory-card">
        <div class="character-shell__section-head">
          <div>
            <div class="card-title">Armory Matrix</div>
            <div class="card-sub">
              Shared Armory belongs to the whole Nest. Role Kit belongs to the profession. Unique
              Kit belongs to the individual lobster bound into that slot.
            </div>
          </div>
          <button type="button" class="btn btn--ghost" @click=${() => props.onNavigate("skills")}>
            ${icons.zap}
            <span>Open loadout studio</span>
          </button>
        </div>

        <div class="character-shell__armory-grid">
          <article class="character-shell__armory-panel">
            <div class="character-shell__memory-panel-head">
              <span class="character-shell__memory-panel-icon">${icons.zap}</span>
              <div>
                <div class="character-shell__memory-panel-title">Shared Armory</div>
                <div class="character-shell__memory-panel-copy">
                  Capabilities every lobster can inherit from the Nest workspace.
                </div>
              </div>
            </div>

            <div class="character-shell__summary-grid">
              <div class="character-shell__summary-card">
                <strong>${SHARED_CAPABILITIES.length}</strong>
                <span>Core chassis</span>
              </div>
              <div class="character-shell__summary-card">
                <strong>${declaredSharedArmory.length}</strong>
                <span>Declared frame</span>
              </div>
              <div class="character-shell__summary-card">
                <strong>${liveSharedArmory.length}</strong>
                <span>Live MCP skills</span>
              </div>
            </div>

            <div class="character-shell__armory-section">
              <div class="character-shell__section-label">Core chassis</div>
              <div class="character-shell__pill-grid">
                ${SHARED_CAPABILITIES.map(
                  (item) => html`
                    <button
                      type="button"
                      class="character-shell__pill"
                      @click=${() => props.onNavigate(item.targetTab)}
                    >
                      <span class="character-shell__pill-icon">${icons[item.icon]}</span>
                      <span>${item.label}</span>
                    </button>
                  `,
                )}
              </div>
            </div>

            <div class="character-shell__armory-section">
              <div class="character-shell__section-label">Declared shared frame</div>
              ${declaredSharedArmory.length > 0
                ? html`
                    <div class="character-shell__crew-tags">
                      ${declaredSharedArmory.map(
                        (item) => html`<span class="character-shell__tag">${item}</span>`,
                      )}
                    </div>
                  `
                : html`<div class="character-shell__empty">
                    No shared frame declared yet. Use Workspace Doctrine to define the Nest's common
                    capability language.
                  </div>`}
            </div>

            <div class="character-shell__armory-section">
              <div class="character-shell__section-label">Live mounted MCP skills</div>
              ${liveSharedArmory.length > 0
                ? html`
                    <div class="character-shell__crew-tags">
                      ${liveSharedArmory.map(
                        (item) => html`<span class="character-shell__tag">${item}</span>`,
                      )}
                    </div>
                  `
                : html`<div class="character-shell__empty">
                    No live MCP skill is mounted yet, so the armory is still mostly chassis.
                  </div>`}
            </div>
          </article>

          <article class="character-shell__armory-panel">
            <div class="character-shell__memory-panel-head">
              <span class="character-shell__memory-panel-icon">${icons.lobster}</span>
              <div>
                <div class="character-shell__memory-panel-title">Role Kit / Unique Kit</div>
                <div class="character-shell__memory-panel-copy">
                  Profession defaults first, then the custom specialization that makes one lobster
                  distinct from another.
                </div>
              </div>
            </div>

            <div class="character-shell__memory-crew-grid">
              ${roleKitCards.map(
                ({ crew, roleKit, uniqueKit }) => html`
                  <article class="character-shell__armory-role-card">
                    <div class="character-shell__crew-top">
                      <span class="character-shell__crew-icon">${icons.lobster}</span>
                      <div>
                        <div class="character-shell__crew-label">${crew.label}</div>
                        <div class="character-shell__crew-summary">
                          ${crew.boundName
                            ? `Bound to ${crew.boundName}`
                            : "Using captain fallback until this slot is pinned"}
                        </div>
                      </div>
                    </div>

                    <div class="character-shell__mission-row">
                      <span class="character-shell__mission-label">Role kit</span>
                      <strong>${roleKit.length}</strong>
                    </div>
                    <div class="character-shell__crew-tags">
                      ${roleKit.map(
                        (item) => html`<span class="character-shell__tag">${item}</span>`,
                      )}
                    </div>

                    <div class="character-shell__mission-row">
                      <span class="character-shell__mission-label">Unique kit</span>
                      <strong>${uniqueKit || "Not defined yet"}</strong>
                    </div>

                    <div class="character-shell__actions">
                      <button
                        type="button"
                        class="btn btn--ghost"
                        @click=${() => props.onNavigate(crew.targetTab)}
                      >
                        ${icons[crew.icon]}
                        <span>Open ${crew.label}</span>
                      </button>
                    </div>
                  </article>
                `,
              )}
            </div>
          </article>
        </div>
      </article>

      <article class="card character-shell__crew-card">
        <div class="character-shell__section-head">
          <div>
            <div class="card-title">Crew Orbit</div>
            <div class="card-sub">
              Smaller lobsters surface multi-agent roles up front so the user can define and inspect
              them. This round turns each slot into a saved crew binding.
            </div>
          </div>
          <button type="button" class="btn btn--ghost" @click=${() => props.onNavigate("agents")}>
            ${icons.folder}
            <span>Open agent registry</span>
          </button>
        </div>

        <div class="character-shell__crew-grid">
          ${crewCards.map(
            (crew) => html`
              <article class="character-shell__crew-member">
                <div class="character-shell__crew-top">
                  <span class="character-shell__crew-icon">${icons.lobster}</span>
                  <div>
                    <div class="character-shell__crew-label">${crew.label}</div>
                    <div class="character-shell__crew-summary">${crew.summary}</div>
                  </div>
                </div>

                <div class="character-shell__crew-meta">
                  <span class="character-shell__badge ${resolveToneClass(crew.tone)}"
                    >${crew.status}</span
                  >
                  <span class="character-shell__crew-bound"
                    >${crew.isPinned
                      ? `Pinned to ${crew.boundName}`
                      : crew.suggestedName
                        ? `Suggested from roster: ${crew.suggestedName}`
                        : "Role slot is still user-definable"}</span
                  >
                </div>

                <div class="character-shell__crew-detail">${crew.detail}</div>

                <div class="character-shell__crew-config">
                  <div class="form-grid character-shell__crew-field-grid">
                    <label class="field">
                      <span>Assigned agent</span>
                      <select
                        .value=${crew.explicitAgentId}
                        @change=${(e: Event) =>
                          props.onCrewAssign(crew.id, (e.target as HTMLSelectElement).value)}
                      >
                        <option value="">
                          ${crew.suggestedName
                            ? `Auto suggestion (${crew.suggestedName})`
                            : "No explicit binding"}
                        </option>
                        ${(props.agentsList?.agents ?? []).map((agent) => {
                          const optionLabel =
                            resolveAgentName(agent, props.agentIdentityById) || agent.id;
                          return html`
                            <option
                              value=${agent.id}
                              ?selected=${agent.id === crew.explicitAgentId}
                            >
                              ${optionLabel}
                            </option>
                          `;
                        })}
                      </select>
                    </label>
                    <label class="field">
                      <span>Unique ability</span>
                      <input
                        type="text"
                        .value=${crew.explicitSpecialty}
                        maxlength="120"
                        placeholder="What makes this lobster distinct?"
                        @input=${(e: Event) =>
                          props.onCrewEdit(
                            crew.id,
                            "specialty",
                            (e.target as HTMLInputElement).value,
                          )}
                      />
                    </label>
                    <label class="field full">
                      <span>Role kit</span>
                      <textarea
                        class="character-shell__crew-notes"
                        .value=${crew.explicitRoleKit.join("\n")}
                        placeholder=${CREW_ROLE_KIT_DEFAULTS[crew.id].join("\n")}
                        @input=${(e: Event) =>
                          props.onCrewEdit(
                            crew.id,
                            "roleKit",
                            (e.target as HTMLTextAreaElement).value,
                          )}
                      ></textarea>
                    </label>
                    <label class="field full">
                      <span>Duty note</span>
                      <textarea
                        class="character-shell__crew-notes"
                        .value=${crew.explicitMission}
                        placeholder="What should this lobster own in the collaboration chain?"
                        @input=${(e: Event) =>
                          props.onCrewEdit(
                            crew.id,
                            "mission",
                            (e.target as HTMLTextAreaElement).value,
                          )}
                      ></textarea>
                    </label>
                  </div>
                </div>

                ${crew.boundWorkspace || crew.boundModel || crew.explicitSpecialty
                  ? html`
                      <div class="character-shell__crew-tags">
                        ${crew.boundWorkspace
                          ? html`<span class="character-shell__tag">${crew.boundWorkspace}</span>`
                          : nothing}
                        ${crew.boundModel
                          ? html`<span class="character-shell__tag">${crew.boundModel}</span>`
                          : nothing}
                        ${crew.explicitRoleKit
                          .slice(0, 2)
                          .map((kit) => html`<span class="character-shell__tag">${kit}</span>`)}
                        ${crew.explicitSpecialty
                          ? html`<span class="character-shell__tag"
                              >${crew.explicitSpecialty}</span
                            >`
                          : nothing}
                      </div>
                    `
                  : nothing}

                <div class="character-shell__actions">
                  <button
                    type="button"
                    class="btn primary"
                    @click=${() => openCrewDetailDialog(crew.id)}
                  >
                    ${icons.lobster}
                    <span>Inspect lobster</span>
                  </button>
                  <button
                    type="button"
                    class="btn btn--ghost"
                    @click=${() => props.onNavigate(crew.targetTab)}
                  >
                    ${icons[crew.icon]}
                    <span>Open ${crew.label}</span>
                  </button>
                  <button
                    type="button"
                    class="btn btn--ghost"
                    @click=${() => props.onCrewReset(crew.id)}
                  >
                    ${icons.refresh}
                    <span>Reset slot</span>
                  </button>
                </div>
              </article>
            `,
          )}
        </div>
      </article>

      <article class="card character-shell__channels-card">
        <div class="character-shell__section-head">
          <div>
            <div class="card-title">Crew Channels</div>
            <div class="card-sub">
              Front-stage visibility for the smaller lobster agents: each role shows its bound
              agent, current branch activity, and the latest session you can jump into.
            </div>
          </div>
          <button type="button" class="btn btn--ghost" @click=${() => props.onNavigate("sessions")}>
            ${icons.fileText}
            <span>Open all sessions</span>
          </button>
        </div>

        <div class="character-shell__crew-session-grid">
          ${crewSessionSummaries.map(({ crew, sessions, activeCrewSessions, latestSession }) => {
            const latestLabel =
              latestSession?.displayName ||
              latestSession?.label ||
              latestSession?.subject ||
              latestSession?.key ||
              "No branch yet";
            return html`
              <article class="character-shell__crew-session-card">
                <div class="character-shell__crew-top">
                  <span class="character-shell__crew-icon">${icons.lobster}</span>
                  <div>
                    <div class="character-shell__crew-label">${crew.label}</div>
                    <div class="character-shell__crew-summary">
                      ${crew.boundName
                        ? `Bound to ${crew.boundName}`
                        : "Using captain fallback until this role is pinned"}
                    </div>
                  </div>
                </div>

                <div class="character-shell__summary-grid">
                  <div class="character-shell__summary-card">
                    <strong>${activeCrewSessions.length}</strong>
                    <span>Active branches</span>
                  </div>
                  <div class="character-shell__summary-card">
                    <strong>${sessions.length}</strong>
                    <span>Total sessions</span>
                  </div>
                </div>

                <div class="character-shell__mission-list">
                  <div class="character-shell__mission-row">
                    <span class="character-shell__mission-label">Latest branch</span>
                    <strong>${latestLabel}</strong>
                  </div>
                  <div class="character-shell__mission-row">
                    <span class="character-shell__mission-label">Last update</span>
                    <strong>
                      ${latestSession?.updatedAt
                        ? formatRelativeTimestamp(latestSession.updatedAt)
                        : crew.boundName
                          ? "Standing by"
                          : "No dedicated session yet"}
                    </strong>
                  </div>
                  <div class="character-shell__mission-row">
                    <span class="character-shell__mission-label">Session target</span>
                    <strong
                      >${latestSession?.key ||
                      crew.explicitAgentId ||
                      crew.boundAgentId ||
                      "Captain fallback"}</strong
                    >
                  </div>
                </div>

                <div class="character-shell__actions">
                  <button
                    type="button"
                    class="btn btn--ghost"
                    ?disabled=${!latestSession}
                    @click=${() => {
                      if (latestSession) {
                        props.onOpenCrewSession(latestSession.key);
                      }
                    }}
                  >
                    ${icons.messageSquare}
                    <span>Open latest branch</span>
                  </button>
                  <button
                    type="button"
                    class="btn btn--ghost"
                    @click=${() => props.onNavigate(crew.targetTab)}
                  >
                    ${icons[crew.icon]}
                    <span>Open ${crew.label}</span>
                  </button>
                </div>
              </article>
            `;
          })}
        </div>
      </article>

      <article class="card character-shell__composer-card">
        <div class="character-shell__section-head">
          <div>
            <div class="card-title">Mission Composer</div>
            <div class="card-sub">
              Turn a user task into a lobster-team dispatch. This bridges your workspace doctrine to
              a real chat handoff.
            </div>
          </div>
          <button type="button" class="btn btn--ghost" @click=${() => props.onNavigate("chat")}>
            ${icons.messageSquare}
            <span>Open bridge</span>
          </button>
        </div>

        <div class="character-shell__composer-grid">
          <div class="character-shell__composer-form">
            <div class="form-grid character-shell__workspace-fields">
              <label class="field full">
                <span>Mission brief</span>
                <textarea
                  class="character-shell__workspace-notes"
                  .value=${missionBrief}
                  placeholder="Describe the task you want the lobster team to execute."
                  @input=${(e: Event) =>
                    props.onMissionEdit("brief", (e.target as HTMLTextAreaElement).value)}
                ></textarea>
              </label>
              <label class="field full">
                <span>Success criteria</span>
                <textarea
                  class="character-shell__workspace-notes"
                  .value=${missionSuccessCriteria}
                  placeholder="What does done look like for this mission?"
                  @input=${(e: Event) =>
                    props.onMissionEdit("successCriteria", (e.target as HTMLTextAreaElement).value)}
                ></textarea>
              </label>
              <label class="field">
                <span>Lead role</span>
                <select
                  .value=${props.missionSettings.leadRole ?? "auto"}
                  @change=${(e: Event) =>
                    props.onMissionLeadRoleChange(
                      (e.target as HTMLSelectElement).value as CharacterMissionLeadRole,
                    )}
                >
                  <option value="auto">Auto (follow workspace flow)</option>
                  ${flowCards.map(
                    (crew) => html`
                      <option value=${crew.id} ?selected=${crew.id === missionLeadRole}>
                        ${CREW_LABELS[crew.id]}
                      </option>
                    `,
                  )}
                </select>
              </label>
            </div>

            <div class="character-shell__dispatch-actions">
              <button
                type="button"
                class="btn primary"
                ?disabled=${!missionBrief.trim()}
                @click=${() => props.onMissionDispatch("draft")}
              >
                ${icons.messageSquare}
                <span>Draft to chat</span>
              </button>
              <button
                type="button"
                class="btn btn--ghost"
                ?disabled=${!missionBrief.trim() || !props.connected}
                @click=${() => props.onMissionDispatch("send")}
              >
                ${icons.send}
                <span>Send now</span>
              </button>
            </div>
          </div>

          <div class="character-shell__dispatch-plan">
            <div class="character-shell__section-label">Dispatch preview</div>
            <div class="character-shell__summary-grid">
              <div class="character-shell__summary-card">
                <strong>${CREW_LABELS[missionLeadRole]}</strong>
                <span>Lead role</span>
              </div>
              <div class="character-shell__summary-card">
                <strong>${missionDispatchTarget}</strong>
                <span>Chat target</span>
              </div>
              <div class="character-shell__summary-card">
                <strong>${flowCards.length}</strong>
                <span>Dispatch stages</span>
              </div>
            </div>

            <div class="character-shell__flow-list">
              ${flowCards.map(
                (crew, index) => html`
                  <div class="character-shell__flow-item">
                    <div class="character-shell__flow-step">${index + 1}</div>
                    <div class="character-shell__flow-body">
                      <div class="character-shell__flow-title">
                        <strong>${CREW_LABELS[crew.id]}</strong>
                        <span
                          >${crew.isPinned && crew.boundName
                            ? `→ ${crew.boundName}`
                            : "→ captain fallback"}</span
                        >
                      </div>
                      <div class="character-shell__flow-copy">
                        ${crew.explicitMission || crew.summary}
                      </div>
                    </div>
                  </div>
                `,
              )}
            </div>

            <div class="character-shell__empty">
              The generated chat dispatch uses your workspace doctrine, current crew bindings, and
              this default handoff chain. It also asks the lead lobster to emit "LOBSTER_STAGE",
              "LOBSTER_STATUS", and "LOBSTER_MEMORY" telemetry lines so the execution deck can sync
              from real session output.
            </div>
          </div>
        </div>
      </article>

      <article class="card character-shell__execution-card">
        <div class="character-shell__section-head">
          <div>
            <div class="card-title">Execution Deck</div>
            <div class="card-sub">
              Once a mission is dispatched, this deck becomes the front-of-house run state: who is
              active, where the handoff is, and whether the chain is blocked or complete.
            </div>
          </div>
          <div class="character-shell__actions">
            <button
              type="button"
              class="btn primary"
              ?disabled=${!executionHasRun ||
              executionStatus === "blocked" ||
              executionStatus === "completed"}
              @click=${() => props.onExecutionAdvance()}
            >
              ${icons.arrowDown}
              <span>Advance handoff</span>
            </button>
            <button
              type="button"
              class="btn btn--ghost"
              ?disabled=${!props.executionSettings.sessionKey?.trim()}
              @click=${() => props.onExecutionOpenChat()}
            >
              ${icons.messageSquare}
              <span>Open active chat</span>
            </button>
            <button
              type="button"
              class="btn btn--ghost"
              ?disabled=${!executionHasRun}
              @click=${() => props.onExecutionClear()}
            >
              ${icons.refresh}
              <span>Archive run</span>
            </button>
          </div>
        </div>

        ${executionHasRun
          ? html`
              <div class="character-shell__execution-grid">
                <div class="character-shell__execution-column">
                  <div class="character-shell__execution-summary">
                    <div class="character-shell__execution-headline">
                      <span class="character-shell__section-label">Active mission</span>
                      <h3 class="character-shell__execution-title">${executionMissionTitle}</h3>
                      <div
                        class="character-shell__execution-status ${resolveExecutionStatusClass(
                          executionStatus,
                        )}"
                      >
                        ${resolveExecutionStatusLabel(executionStatus)}
                      </div>
                    </div>

                    <div class="character-shell__summary-grid">
                      <div class="character-shell__summary-card">
                        <strong>${CREW_LABELS[executionLeadRole]}</strong>
                        <span>Lead role</span>
                      </div>
                      <div class="character-shell__summary-card">
                        <strong>${executionActiveCrew?.label ?? "Standby"}</strong>
                        <span>Current stage</span>
                      </div>
                      <div class="character-shell__summary-card">
                        <strong>${executionStageCount}</strong>
                        <span>Total stages</span>
                      </div>
                      <div class="character-shell__summary-card">
                        <strong>${executionCompletedCount}/${executionStageCount}</strong>
                        <span>Completed</span>
                      </div>
                      <div class="character-shell__summary-card">
                        <strong>${executionAssistantTurns}</strong>
                        <span>Assistant turns</span>
                      </div>
                      <div class="character-shell__summary-card">
                        <strong>${executionToolCalls}</strong>
                        <span>Tool updates</span>
                      </div>
                    </div>

                    <div class="character-shell__mission-list">
                      <div class="character-shell__mission-row">
                        <span class="character-shell__mission-label">Lead agent</span>
                        <strong>
                          ${executionLeadCrew?.boundName ||
                          props.executionSettings.leadAgentId ||
                          "Captain fallback"}
                        </strong>
                      </div>
                      <div class="character-shell__mission-row">
                        <span class="character-shell__mission-label">Active session</span>
                        <strong
                          >${props.executionSettings.sessionKey ?? "No session bound yet"}</strong
                        >
                      </div>
                      <div class="character-shell__mission-row">
                        <span class="character-shell__mission-label">Started</span>
                        <strong>${executionStartedLabel ?? "Just now"}</strong>
                      </div>
                      <div class="character-shell__mission-row">
                        <span class="character-shell__mission-label">Last update</span>
                        <strong
                          >${executionUpdatedLabel ?? executionStartedLabel ?? "Just now"}</strong
                        >
                      </div>
                      <div class="character-shell__mission-row">
                        <span class="character-shell__mission-label">Live activity</span>
                        <strong>
                          ${executionLastActivityLabel ??
                          executionUpdatedLabel ??
                          executionStartedLabel ??
                          "Waiting for runtime activity"}
                        </strong>
                      </div>
                      ${executionSuccessCriteria
                        ? html`
                            <div class="character-shell__mission-row">
                              <span class="character-shell__mission-label">Success criteria</span>
                              <strong>${executionSuccessCriteria}</strong>
                            </div>
                          `
                        : nothing}
                    </div>

                    ${executionLatestSignal
                      ? html`<div class="character-shell__execution-signal">
                          <span class="character-shell__mission-label">Live signal</span>
                          <strong>${executionLatestSignal}</strong>
                        </div>`
                      : nothing}
                  </div>
                </div>

                <div class="character-shell__execution-column">
                  <div class="character-shell__section-label">Stage flow</div>
                  <div class="character-shell__execution-stage-list">
                    ${executionStages.map((stage, index) => {
                      const crew = crewCardByRole[stage.roleId] ?? null;
                      return html`
                        <article
                          class="character-shell__execution-stage ${resolveExecutionStageClass(
                            stage.state,
                          )}"
                        >
                          <div class="character-shell__execution-stage-top">
                            <div class="character-shell__execution-stage-step">${index + 1}</div>
                            <div class="character-shell__execution-stage-main">
                              <div class="character-shell__execution-stage-title">
                                <strong>${CREW_LABELS[stage.roleId]}</strong>
                                <span
                                  >${crew?.boundName
                                    ? `→ ${crew.boundName}`
                                    : "→ captain fallback"}</span
                                >
                              </div>
                              <div class="character-shell__execution-stage-copy">
                                ${crew?.explicitMission ||
                                crew?.summary ||
                                "No custom duty note yet."}
                              </div>
                            </div>
                            <div class="character-shell__execution-stage-state">
                              <span class="character-shell__execution-stage-icon">
                                ${resolveExecutionStageIcon(stage.state)}
                              </span>
                              <span>${resolveExecutionStageLabel(stage.state)}</span>
                            </div>
                          </div>

                          <div class="character-shell__execution-stage-meta">
                            ${crew?.explicitSpecialty
                              ? html`<span class="character-shell__tag"
                                  >${crew.explicitSpecialty}</span
                                >`
                              : nothing}
                            ${stage.updatedAt
                              ? html`<span class="character-shell__tag"
                                  >${formatRelativeTimestamp(stage.updatedAt)}</span
                                >`
                              : nothing}
                          </div>

                          <label class="field full">
                            <span>Stage note</span>
                            <textarea
                              class="character-shell__execution-note"
                              .value=${stage.note ?? ""}
                              placeholder="Record handoff context, blockers, or verification notes."
                              @input=${(e: Event) =>
                                props.onExecutionStageNoteChange(
                                  stage.roleId,
                                  (e.target as HTMLTextAreaElement).value,
                                )}
                            ></textarea>
                          </label>

                          <div class="character-shell__execution-stage-actions">
                            <button
                              type="button"
                              class="btn btn--ghost btn--sm"
                              ?disabled=${stage.state === "active"}
                              @click=${() =>
                                props.onExecutionStageStateChange(stage.roleId, "active")}
                            >
                              ${icons.loader}
                              <span>Set active</span>
                            </button>
                            <button
                              type="button"
                              class="btn btn--ghost btn--sm"
                              ?disabled=${stage.state === "done"}
                              @click=${() =>
                                props.onExecutionStageStateChange(stage.roleId, "done")}
                            >
                              ${icons.check}
                              <span>Mark done</span>
                            </button>
                            <button
                              type="button"
                              class="btn btn--ghost btn--sm"
                              ?disabled=${stage.state === "blocked"}
                              @click=${() =>
                                props.onExecutionStageStateChange(stage.roleId, "blocked")}
                            >
                              ${icons.x}
                              <span>Block</span>
                            </button>
                          </div>
                        </article>
                      `;
                    })}
                  </div>
                </div>
              </div>
            `
          : html`<div class="character-shell__empty">
              No mission run yet. Dispatch from Mission Composer and the crew handoff state will
              appear here.
            </div>`}
      </article>

      <article class="card character-shell__memory-card">
        <div class="character-shell__section-head">
          <div>
            <div class="card-title">Nest Workspace</div>
            <div class="card-sub">
              Three memory layers live together here: shared workspace memory, role-level personal
              memory, and the temporary mission trace created by the active run.
            </div>
          </div>
          <div class="character-shell__actions">
            <span
              class="character-shell__badge ${props.characterMemoryLoading
                ? "character-shell__badge--active"
                : "character-shell__badge--ready"}"
            >
              ${props.characterMemoryLoading ? "Syncing memory" : "Memory mirror"}
            </span>
            <button type="button" class="btn btn--ghost" @click=${() => props.onNavigate("dreams")}>
              ${icons.brain}
              <span>Open dreams</span>
            </button>
            <button type="button" class="btn btn--ghost" @click=${() => props.onRefresh()}>
              ${icons.refresh}
              <span>Refresh shell</span>
            </button>
          </div>
        </div>

        <div class="character-shell__memory-grid">
          <article class="character-shell__memory-panel">
            <div class="character-shell__memory-panel-head">
              <span class="character-shell__memory-panel-icon">${icons.book}</span>
              <div>
                <div class="character-shell__memory-panel-title">Shared Memory</div>
                <div class="character-shell__memory-panel-copy">
                  The captain-facing workspace memory that the whole lobster crew can inherit from.
                </div>
              </div>
            </div>

            <div class="character-shell__summary-grid">
              <div class="character-shell__summary-card">
                <strong>${sharedMemoryInsightCount}</strong>
                <span>Durable notes surfaced</span>
              </div>
              <div class="character-shell__summary-card">
                <strong>${props.dreamingStatus?.shortTermCount ?? 0}</strong>
                <span>Short-term queue</span>
              </div>
              <div class="character-shell__summary-card">
                <strong>${props.dreamingStatus?.promotedToday ?? 0}</strong>
                <span>Promoted today</span>
              </div>
            </div>

            <div class="character-shell__mission-list">
              <div class="character-shell__mission-row">
                <span class="character-shell__mission-label">Memory owner</span>
                <strong>${mainAgentName}</strong>
              </div>
              <div class="character-shell__mission-row">
                <span class="character-shell__mission-label">Workspace file</span>
                <strong>${sharedMemoryEntry?.fileName ?? "MEMORY.md"}</strong>
              </div>
              <div class="character-shell__mission-row">
                <span class="character-shell__mission-label">Workspace</span>
                <strong
                  >${sharedMemoryEntry?.workspace ||
                  mainAgent?.workspace ||
                  "No workspace path detected"}</strong
                >
              </div>
              <div class="character-shell__mission-row">
                <span class="character-shell__mission-label">Last memory sync</span>
                <strong>
                  ${sharedMemoryUpdatedLabel ??
                  (props.characterMemoryLoading
                    ? "Loading memory file"
                    : sharedMemoryEntry?.missing
                      ? "Memory file not created yet"
                      : "No sync timestamp available")}
                </strong>
              </div>
            </div>

            ${sharedMemoryPreview
              ? html`
                  <div class="character-shell__memory-preview">${sharedMemoryPreview}</div>
                  <div class="character-shell__memory-note-list">
                    ${sharedMemoryHighlights.map(
                      (item) => html`<div class="character-shell__memory-note">${item}</div>`,
                    )}
                  </div>
                `
              : html`<div class="character-shell__empty">
                  ${props.characterMemoryLoading
                    ? "Shared memory is syncing from the workspace."
                    : sharedMemoryEntry?.missing
                      ? "No durable shared memory file exists yet. The Nest is ready, but still blank."
                      : "No shared memory snapshot is visible yet."}
                </div>`}
            ${sharedMemoryShards.length > 0
              ? html`
                  <div class="character-shell__section-label">Recent memory shards</div>
                  <div class="character-shell__memory-shard-grid">
                    ${sharedMemoryShards.map((shard) => renderMemoryShardCard(shard))}
                  </div>
                `
              : nothing}
          </article>

          <article class="character-shell__memory-panel">
            <div class="character-shell__memory-panel-head">
              <span class="character-shell__memory-panel-icon">${icons.scrollText}</span>
              <div>
                <div class="character-shell__memory-panel-title">Mission Memory</div>
                <div class="character-shell__memory-panel-copy">
                  The live run trace that can later be promoted into durable memory.
                </div>
              </div>
            </div>

            <div class="character-shell__summary-grid">
              <div class="character-shell__summary-card">
                <strong
                  >${executionHasRun
                    ? resolveExecutionStatusLabel(executionStatus)
                    : "Idle"}</strong
                >
                <span>Mission state</span>
              </div>
              <div class="character-shell__summary-card">
                <strong>${missionStageNotesCount}</strong>
                <span>Stage notes saved</span>
              </div>
              <div class="character-shell__summary-card">
                <strong>${missionMemoryHighlights.length}</strong>
                <span>Memory cues</span>
              </div>
            </div>

            <div class="character-shell__mission-list">
              <div class="character-shell__mission-row">
                <span class="character-shell__mission-label">Active mission</span>
                <strong>${executionMissionTitle || missionBrief || "No active mission"}</strong>
              </div>
              <div class="character-shell__mission-row">
                <span class="character-shell__mission-label">Current handoff</span>
                <strong>${executionActiveCrew?.label ?? "Standby"}</strong>
              </div>
              <div class="character-shell__mission-row">
                <span class="character-shell__mission-label">Bound session</span>
                <strong
                  >${props.executionSettings.sessionKey ??
                  latestSession?.key ??
                  "No session bound yet"}</strong
                >
              </div>
              <div class="character-shell__mission-row">
                <span class="character-shell__mission-label">Last activity</span>
                <strong>
                  ${executionLastActivityLabel ??
                  executionUpdatedLabel ??
                  (executionHasRun ? "Waiting for runtime telemetry" : "No run yet")}
                </strong>
              </div>
            </div>

            ${missionMemoryHighlights.length > 0
              ? html`
                  <div class="character-shell__memory-note-list">
                    ${missionMemoryHighlights.map(
                      (item) => html`<div class="character-shell__memory-note">${item}</div>`,
                    )}
                  </div>
                  <div class="character-shell__actions">
                    <button
                      type="button"
                      class="btn primary"
                      ?disabled=${!nestPromotionAgentId ||
                      !missionPrimaryCue ||
                      props.agentFileSaving}
                      @click=${() => props.onPromoteMemory(nestPromotionAgentId, missionPrimaryCue)}
                    >
                      ${icons.book}
                      <span>Promote to Nest</span>
                    </button>
                    <button
                      type="button"
                      class="btn btn--ghost"
                      ?disabled=${!nestPromotionAgentId ||
                      !executionStageCue ||
                      props.agentFileSaving}
                      @click=${() => props.onPromoteMemory(nestPromotionAgentId, executionStageCue)}
                    >
                      ${icons.scrollText}
                      <span>Promote active note</span>
                    </button>
                  </div>
                `
              : html`<div class="character-shell__empty">
                  Dispatch a mission and let the crew emit telemetry so temporary mission memory can
                  start accumulating here.
                </div>`}
          </article>
        </div>

        <div class="character-shell__section-label">Personal memory channels</div>
        <div class="character-shell__memory-crew-grid">
          ${crewMemoryCards.map(
            ({
              crew,
              memoryAgentId,
              entry,
              memoryPreview,
              memoryHighlights,
              memoryShards,
              memoryInsightCount,
              memoryUpdatedLabel,
              usingCaptainFallback,
              promotionNote,
            }) => html`
              <article class="character-shell__memory-crew-card">
                <div class="character-shell__crew-top">
                  <span class="character-shell__crew-icon">${icons.lobster}</span>
                  <div>
                    <div class="character-shell__crew-label">${crew.label}</div>
                    <div class="character-shell__crew-summary">
                      ${crew.boundName
                        ? `Memory source: ${crew.boundName}`
                        : usingCaptainFallback
                          ? `Borrowing captain memory from ${mainAgentName}`
                          : "Dedicated memory channel not assigned yet"}
                    </div>
                  </div>
                </div>

                <div class="character-shell__crew-meta">
                  <span
                    class="character-shell__badge ${entry?.content
                      ? "character-shell__badge--active"
                      : "character-shell__badge--ready"}"
                  >
                    ${entry?.content
                      ? "Memory linked"
                      : usingCaptainFallback
                        ? "Captain fallback"
                        : "Awaiting file"}
                  </span>
                  <span class="character-shell__crew-bound">
                    ${entry?.fileName ||
                    (usingCaptainFallback ? "Captain MEMORY.md" : "No MEMORY.md discovered")}
                  </span>
                </div>

                <div class="character-shell__summary-grid">
                  <div class="character-shell__summary-card">
                    <strong>${memoryInsightCount}</strong>
                    <span>Visible notes</span>
                  </div>
                  <div class="character-shell__summary-card">
                    <strong>${memoryUpdatedLabel ?? "Pending"}</strong>
                    <span>Last sync</span>
                  </div>
                </div>

                ${memoryPreview
                  ? html`
                      <div class="character-shell__memory-preview">${memoryPreview}</div>
                      <div class="character-shell__memory-note-list">
                        ${memoryHighlights.map(
                          (item) => html`<div class="character-shell__memory-note">${item}</div>`,
                        )}
                      </div>
                    `
                  : html`<div class="character-shell__empty">
                      ${entry?.error
                        ? `Memory mirror unavailable: ${entry.error}`
                        : usingCaptainFallback
                          ? "This role has not been pinned yet, so it inherits the captain's shared memory lane."
                          : entry?.missing
                            ? "No dedicated memory file exists yet for this lobster."
                            : props.characterMemoryLoading
                              ? "Loading personal memory snapshot."
                              : "No personal memory snapshot is visible yet."}
                    </div>`}
                ${memoryShards.length > 0
                  ? html`
                      <div class="character-shell__memory-shard-grid">
                        ${memoryShards.map((shard) => renderMemoryShardCard(shard))}
                      </div>
                    `
                  : nothing}

                <div class="character-shell__actions">
                  <button
                    type="button"
                    class="btn btn--ghost"
                    @click=${() => props.onNavigate(crew.targetTab)}
                  >
                    ${icons[crew.icon]}
                    <span>Open ${crew.label}</span>
                  </button>
                  <button
                    type="button"
                    class="btn btn--ghost"
                    ?disabled=${!memoryAgentId || !promotionNote || props.agentFileSaving}
                    @click=${() => props.onPromoteMemory(memoryAgentId, promotionNote)}
                  >
                    ${icons.scrollText}
                    <span>Promote role note</span>
                  </button>
                </div>
              </article>
            `,
          )}
        </div>

        ${props.characterMemoryError
          ? html`<div class="character-shell__alert">${props.characterMemoryError}</div>`
          : nothing}
      </article>

      <article class="card character-shell__workspace-card">
        <div class="character-shell__section-head">
          <div>
            <div class="card-title">Workspace Doctrine</div>
            <div class="card-sub">
              Shared rules for the whole lobster team: one mission, one memory protocol, one common
              chassis, and one default handoff chain.
            </div>
          </div>
          <button type="button" class="btn btn--ghost" @click=${() => props.onWorkspaceFlowReset()}>
            ${icons.refresh}
            <span>Reset default flow</span>
          </button>
        </div>

        <div class="character-shell__workspace-grid">
          <div class="character-shell__workspace-form">
            <div class="form-grid character-shell__workspace-fields">
              <label class="field full">
                <span>Workspace objective</span>
                <textarea
                  class="character-shell__workspace-notes"
                  .value=${workspaceObjective}
                  placeholder="What is this lobster team trying to achieve together?"
                  @input=${(e: Event) =>
                    props.onWorkspaceEdit("objective", (e.target as HTMLTextAreaElement).value)}
                ></textarea>
              </label>
              <label class="field full">
                <span>Shared memory policy</span>
                <textarea
                  class="character-shell__workspace-notes"
                  .value=${sharedMemoryPolicy}
                  placeholder="How do personal memories get promoted into the shared memory pool?"
                  @input=${(e: Event) =>
                    props.onWorkspaceEdit(
                      "sharedMemoryPolicy",
                      (e.target as HTMLTextAreaElement).value,
                    )}
                ></textarea>
              </label>
              <label class="field full">
                <span>Shared capability frame</span>
                <textarea
                  class="character-shell__workspace-notes"
                  .value=${sharedCapabilitiesText}
                  placeholder="One capability per line, for example: session routing"
                  @input=${(e: Event) =>
                    props.onWorkspaceCapabilitiesChange((e.target as HTMLTextAreaElement).value)}
                ></textarea>
              </label>
              <label class="field full">
                <span>Handoff protocol</span>
                <textarea
                  class="character-shell__workspace-notes"
                  .value=${handoffProtocol}
                  placeholder="When does one lobster escalate, verify, or hand off to the next?"
                  @input=${(e: Event) =>
                    props.onWorkspaceEdit(
                      "handoffProtocol",
                      (e.target as HTMLTextAreaElement).value,
                    )}
                ></textarea>
              </label>
            </div>
          </div>

          <div class="character-shell__workspace-flow">
            <div class="character-shell__section-label">Default collaboration chain</div>
            <div class="character-shell__flow-list">
              ${flowCards.map(
                (crew, index) => html`
                  <div class="character-shell__flow-item">
                    <div class="character-shell__flow-step">${index + 1}</div>
                    <div class="character-shell__flow-body">
                      <div class="character-shell__flow-title">
                        <strong>${CREW_LABELS[crew.id]}</strong>
                        <span
                          >${crew.boundName ? `→ ${crew.boundName}` : "→ unbound role slot"}</span
                        >
                      </div>
                      <div class="character-shell__flow-copy">
                        ${crew.explicitMission || crew.summary}
                      </div>
                    </div>
                    <div class="character-shell__flow-actions">
                      <button
                        type="button"
                        class="btn btn--ghost btn--sm"
                        ?disabled=${index === 0}
                        @click=${() => props.onWorkspaceFlowMove(crew.id, "up")}
                      >
                        Up
                      </button>
                      <button
                        type="button"
                        class="btn btn--ghost btn--sm"
                        ?disabled=${index === flowCards.length - 1}
                        @click=${() => props.onWorkspaceFlowMove(crew.id, "down")}
                      >
                        Down
                      </button>
                    </div>
                  </div>
                `,
              )}
            </div>

            <div class="character-shell__summary-grid">
              <div class="character-shell__summary-card">
                <strong>${props.workspaceSettings.sharedCapabilities?.length ?? 0}</strong>
                <span>Shared abilities</span>
              </div>
              <div class="character-shell__summary-card">
                <strong>${flowCards.length}</strong>
                <span>Flow stages</span>
              </div>
              <div class="character-shell__summary-card">
                <strong>${assignedCrewCount}</strong>
                <span>Assigned roles</span>
              </div>
            </div>
          </div>
        </div>
      </article>

      <div class="character-shell__status-grid">
        <article class="card character-shell__mission-card">
          <div class="card-title">Mission Board</div>
          <div class="card-sub">
            What the system is doing now, what wakes next, and what needs care.
          </div>

          <div class="character-shell__summary-grid">
            <div class="character-shell__summary-card">
              <strong>${activeSessions}</strong>
              <span>Live branches</span>
            </div>
            <div class="character-shell__summary-card">
              <strong>${nextWakeAt ? formatRelativeTimestamp(nextWakeAt) : "Idle"}</strong>
              <span>Next wake</span>
            </div>
            <div class="character-shell__summary-card">
              <strong>${props.attentionItems.length}</strong>
              <span>Watch items</span>
            </div>
          </div>

          <div class="character-shell__mission-list">
            <div class="character-shell__mission-row">
              <span class="character-shell__mission-label">Current work</span>
              <strong>${workLabel}</strong>
            </div>
            <div class="character-shell__mission-row">
              <span class="character-shell__mission-label">Latest branch</span>
              <strong>
                ${latestSession
                  ? `${latestSession.displayName || latestSession.label || latestSession.key} · ${latestSession.updatedAt ? formatRelativeTimestamp(latestSession.updatedAt) : "unknown"}`
                  : "No recent session branch"}
              </strong>
            </div>
            <div class="character-shell__mission-row">
              <span class="character-shell__mission-label">Memory cycle</span>
              <strong>
                ${props.dreamingStatus?.enabled
                  ? `${props.dreamingStatus.mode.toUpperCase()} · ${props.dreamingStatus.promotedTotal} promoted`
                  : "Manual memory only"}
              </strong>
            </div>
          </div>

          <div class="character-shell__attention-stack">
            ${props.attentionItems.length > 0
              ? props.attentionItems.slice(0, 3).map(
                  (item) => html`
                    <div class="character-shell__attention-item">
                      <span
                        class="character-shell__attention-dot character-shell__attention-dot--${item.severity}"
                      ></span>
                      <div>
                        <div class="character-shell__attention-title">${item.title}</div>
                        <div class="character-shell__attention-copy">${item.description}</div>
                      </div>
                    </div>
                  `,
                )
              : html`<div class="character-shell__empty">
                  No active alerts. The mission board is clear.
                </div>`}
          </div>

          <div class="character-shell__actions">
            <button
              type="button"
              class="btn btn--ghost"
              @click=${() => props.onNavigate("sessions")}
            >
              ${icons.fileText}
              <span>Open sessions</span>
            </button>
            <button type="button" class="btn btn--ghost" @click=${() => props.onNavigate("cron")}>
              ${icons.loader}
              <span>Open cron</span>
            </button>
          </div>
        </article>

        <article class="card character-shell__dock-card">
          <div class="card-title">World Dock</div>
          <div class="card-sub">
            Shared world state for the whole workspace: channels, live presence, and hardware nodes.
          </div>

          <div class="character-shell__summary-grid">
            <div class="character-shell__summary-card">
              <strong>${liveChannels}</strong>
              <span>Live channels</span>
            </div>
            <div class="character-shell__summary-card">
              <strong>${props.presenceEntries.length}</strong>
              <span>Presence beacons</span>
            </div>
            <div class="character-shell__summary-card">
              <strong>${props.nodes.length}</strong>
              <span>Paired nodes</span>
            </div>
          </div>

          <div class="character-shell__dock-list">
            <div class="character-shell__mission-row">
              <span class="character-shell__mission-label">Connection</span>
              <strong>${props.connected ? "Gateway linked" : "Open overview to reconnect"}</strong>
            </div>
            <div class="character-shell__mission-row">
              <span class="character-shell__mission-label">Dock role</span>
              <strong>${props.hello?.auth?.role || "operator"}</strong>
            </div>
            <div class="character-shell__mission-row">
              <span class="character-shell__mission-label">Next shared wake</span>
              <strong
                >${nextWakeAt ? formatRelativeTimestamp(nextWakeAt) : "No wake scheduled"}</strong
              >
            </div>
          </div>

          ${channelLabels.length > 0
            ? html`
                <div class="character-shell__section-label">Visible channel lanes</div>
                <div class="character-shell__crew-tags">
                  ${channelLabels
                    .slice(0, 6)
                    .map((label) => html`<span class="character-shell__tag">${label}</span>`)}
                </div>
              `
            : html`
                <div class="character-shell__empty">
                  No channel lanes are visible yet. Connect one to give the crew a world surface.
                </div>
              `}

          <div class="character-shell__actions">
            <button
              type="button"
              class="btn btn--ghost"
              @click=${() => props.onNavigate("channels")}
            >
              ${icons.link}
              <span>Channels</span>
            </button>
            <button
              type="button"
              class="btn btn--ghost"
              @click=${() => props.onNavigate("instances")}
            >
              ${icons.radio}
              <span>Instances</span>
            </button>
            <button type="button" class="btn btn--ghost" @click=${() => props.onNavigate("nodes")}>
              ${icons.monitor}
              <span>Nodes</span>
            </button>
          </div>
        </article>
      </div>

      ${crewCards.map((crew) => {
        const sessionSummary = crewSessionSummaryByRole[crew.id];
        const memorySummary = crewMemoryByRole[crew.id];
        const stage = executionStages.find((entry) => entry.roleId === crew.id) ?? null;
        const roleKit =
          crew.explicitRoleKit.length > 0 ? crew.explicitRoleKit : CREW_ROLE_KIT_DEFAULTS[crew.id];
        const roleIndex = flowCards.findIndex((entry) => entry.id === crew.id);
        const nextCrew = roleIndex >= 0 ? (flowCards[roleIndex + 1] ?? null) : null;
        const memoryBoundary = memorySummary?.usingCaptainFallback
          ? `This slot currently inherits ${mainAgentName}'s shared memory lane until a dedicated lobster is pinned.`
          : crew.id === "archivist"
            ? "Archivist can inspect both personal memory and shared Nest memory, then decide what gets promoted."
            : crew.boundName
              ? `${crew.boundName} keeps a personal memory lane and promotes stable learnings through the Nest policy.`
              : "No dedicated personal memory lane is separated yet for this role.";
        const latestBranchLabel =
          sessionSummary?.latestSession?.displayName ||
          sessionSummary?.latestSession?.label ||
          sessionSummary?.latestSession?.subject ||
          sessionSummary?.latestSession?.key ||
          "No branch yet";
        const recentHandoff =
          stage?.note?.trim() ||
          (executionActiveStage?.roleId === crew.id ? executionLatestSignal : "") ||
          crew.explicitMission ||
          "No recent handoff recorded yet.";
        const seals = resolveCrewSeals({
          crew,
          stage,
          lastError: props.lastError,
          execApprovalBusy: props.execApprovalBusy,
          blockedSkills: blockedSkills.length,
        });

        return html`
          <dialog
            id=${buildCrewDialogId(crew.id)}
            class="character-shell__crew-dialog"
            @click=${(e: Event) => {
              const dialog = e.currentTarget as HTMLDialogElement;
              if (e.target === dialog) {
                dialog.close();
              }
            }}
          >
            <div class="character-shell__crew-dialog-panel">
              <div class="character-shell__crew-dialog-header">
                <div class="character-shell__crew-dialog-titlewrap">
                  <div class="character-shell__eyebrow">Crew Detail</div>
                  <div class="character-shell__crew-dialog-title">${crew.label}</div>
                  <div class="character-shell__crew-summary">${crew.summary}</div>
                </div>
                <button
                  type="button"
                  class="btn btn--sm"
                  @click=${(e: Event) => {
                    (e.currentTarget as HTMLElement).closest("dialog")?.close();
                  }}
                >
                  Close
                </button>
              </div>

              <div class="character-shell__crew-dialog-body">
                <div class="character-shell__memory-panel">
                  <div class="character-shell__crew-top">
                    <span class="character-shell__crew-icon">${icons.lobster}</span>
                    <div>
                      <div class="character-shell__crew-label">
                        ${crew.boundName || mainAgentName}
                      </div>
                      <div class="character-shell__crew-summary">
                        ${crew.isPinned
                          ? `Pinned lobster for ${crew.label}`
                          : "Captain fallback until you pin a dedicated lobster"}
                      </div>
                    </div>
                  </div>

                  <div class="character-shell__meta-row">
                    <span class="character-shell__badge ${resolveToneClass(crew.tone)}"
                      >${crew.status}</span
                    >
                    ${stage
                      ? html`
                          <span class="character-shell__badge character-shell__badge--ready">
                            ${resolveExecutionStageLabel(stage.state)}
                          </span>
                        `
                      : nothing}
                    ${crew.boundModel
                      ? html`<span class="character-shell__badge character-shell__badge--ready"
                          >${crew.boundModel}</span
                        >`
                      : nothing}
                  </div>

                  <div class="character-shell__summary-grid">
                    <div class="character-shell__summary-card">
                      <strong>${sessionSummary?.activeCrewSessions.length ?? 0}</strong>
                      <span>Active branches</span>
                    </div>
                    <div class="character-shell__summary-card">
                      <strong>${memorySummary?.memoryInsightCount ?? 0}</strong>
                      <span>Visible memories</span>
                    </div>
                    <div class="character-shell__summary-card">
                      <strong>${roleKit.length}</strong>
                      <span>Role kit modules</span>
                    </div>
                  </div>
                </div>

                <div class="character-shell__memory-panel">
                  <div class="character-shell__section-label">Memory boundary</div>
                  <div class="character-shell__memory-preview">${memoryBoundary}</div>
                  <div class="character-shell__mission-list">
                    <div class="character-shell__mission-row">
                      <span class="character-shell__mission-label">Memory source</span>
                      <strong>
                        ${memorySummary?.entry?.fileName ||
                        (memorySummary?.usingCaptainFallback
                          ? "Captain MEMORY.md"
                          : "Not linked yet")}
                      </strong>
                    </div>
                    <div class="character-shell__mission-row">
                      <span class="character-shell__mission-label">Last sync</span>
                      <strong>${memorySummary?.memoryUpdatedLabel ?? "Pending"}</strong>
                    </div>
                  </div>
                  ${memorySummary?.memoryHighlights.length
                    ? html`
                        <div class="character-shell__memory-note-list">
                          ${memorySummary.memoryHighlights.map(
                            (item) => html`<div class="character-shell__memory-note">${item}</div>`,
                          )}
                        </div>
                      `
                    : html`<div class="character-shell__empty">
                        No personal memory shard is visible yet for this lobster.
                      </div>`}
                  ${memorySummary?.memoryShards.length
                    ? html`
                        <div class="character-shell__memory-shard-grid">
                          ${memorySummary.memoryShards.map((shard) => renderMemoryShardCard(shard))}
                        </div>
                      `
                    : nothing}
                </div>

                <div class="character-shell__memory-panel">
                  <div class="character-shell__section-label">Role kit</div>
                  <div class="character-shell__crew-tags">
                    ${roleKit.map(
                      (item) => html`<span class="character-shell__tag">${item}</span>`,
                    )}
                  </div>
                  <div class="character-shell__section-label">Unique kit</div>
                  ${crew.explicitSpecialty
                    ? html`<div class="character-shell__memory-note">
                        ${crew.explicitSpecialty}
                      </div>`
                    : html`<div class="character-shell__empty">
                        No unique specialization defined yet for this lobster.
                      </div>`}
                </div>

                <div class="character-shell__memory-panel">
                  <div class="character-shell__section-label">Seal badges</div>
                  ${seals.length > 0
                    ? html`
                        <div class="character-shell__seal-list">
                          ${seals.map(
                            (seal) =>
                              html`<span class="character-shell__seal ${seal.className}"
                                >${seal.label}</span
                              >`,
                          )}
                        </div>
                      `
                    : html`<div class="character-shell__empty">
                        No current policy or approval seal is attached to this lobster.
                      </div>`}
                </div>

                <div class="character-shell__memory-panel">
                  <div class="character-shell__section-label">Recent handoff</div>
                  <div class="character-shell__handoff-card">
                    <div class="character-shell__handoff-row">
                      <span class="character-shell__mission-label">Summary</span>
                      <strong>${recentHandoff}</strong>
                    </div>
                    <div class="character-shell__handoff-row">
                      <span class="character-shell__mission-label">Artifact</span>
                      <strong>${latestBranchLabel}</strong>
                    </div>
                    <div class="character-shell__handoff-row">
                      <span class="character-shell__mission-label">Confidence</span>
                      <strong>${resolveCrewConfidence(stage?.state)}</strong>
                    </div>
                    <div class="character-shell__handoff-row">
                      <span class="character-shell__mission-label">Blocker</span>
                      <strong>
                        ${stage?.state === "blocked"
                          ? props.lastError || stage.note || "This handoff is currently blocked."
                          : "No blocker reported"}
                      </strong>
                    </div>
                    <div class="character-shell__handoff-row">
                      <span class="character-shell__mission-label">Next step</span>
                      <strong>
                        ${stage?.state === "done"
                          ? nextCrew
                            ? `Hand off to ${nextCrew.label}`
                            : "Delivery ready"
                          : stage?.state === "active"
                            ? "Continue current stage"
                            : stage?.state === "blocked"
                              ? "Resolve the blocker before handoff"
                              : "Await assignment"}
                      </strong>
                    </div>
                  </div>
                </div>

                <div class="character-shell__memory-panel">
                  <div class="character-shell__section-label">Edit role setup</div>
                  <div class="form-grid character-shell__crew-field-grid">
                    <label class="field">
                      <span>Assigned agent</span>
                      <select
                        .value=${crew.explicitAgentId}
                        @change=${(e: Event) =>
                          props.onCrewAssign(crew.id, (e.target as HTMLSelectElement).value)}
                      >
                        <option value="">
                          ${crew.suggestedName
                            ? `Auto suggestion (${crew.suggestedName})`
                            : "No explicit binding"}
                        </option>
                        ${(props.agentsList?.agents ?? []).map((agent) => {
                          const optionLabel =
                            resolveAgentName(agent, props.agentIdentityById) || agent.id;
                          return html`
                            <option
                              value=${agent.id}
                              ?selected=${agent.id === crew.explicitAgentId}
                            >
                              ${optionLabel}
                            </option>
                          `;
                        })}
                      </select>
                    </label>
                    <label class="field">
                      <span>Unique ability</span>
                      <input
                        type="text"
                        .value=${crew.explicitSpecialty}
                        maxlength="120"
                        placeholder="What makes this lobster distinct?"
                        @input=${(e: Event) =>
                          props.onCrewEdit(
                            crew.id,
                            "specialty",
                            (e.target as HTMLInputElement).value,
                          )}
                      />
                    </label>
                    <label class="field full">
                      <span>Role kit</span>
                      <textarea
                        class="character-shell__crew-notes"
                        .value=${crew.explicitRoleKit.join("\n")}
                        placeholder=${CREW_ROLE_KIT_DEFAULTS[crew.id].join("\n")}
                        @input=${(e: Event) =>
                          props.onCrewEdit(
                            crew.id,
                            "roleKit",
                            (e.target as HTMLTextAreaElement).value,
                          )}
                      ></textarea>
                    </label>
                    <label class="field full">
                      <span>Duty note</span>
                      <textarea
                        class="character-shell__crew-notes"
                        .value=${crew.explicitMission}
                        placeholder="What should this lobster own in the collaboration chain?"
                        @input=${(e: Event) =>
                          props.onCrewEdit(
                            crew.id,
                            "mission",
                            (e.target as HTMLTextAreaElement).value,
                          )}
                      ></textarea>
                    </label>
                  </div>
                </div>
              </div>

              <div class="character-shell__crew-dialog-footer">
                <button
                  type="button"
                  class="btn primary"
                  @click=${() => props.onNavigate(crew.targetTab)}
                >
                  ${icons[crew.icon]}
                  <span>Open ${crew.label}</span>
                </button>
                <button
                  type="button"
                  class="btn btn--ghost"
                  ?disabled=${!sessionSummary?.latestSession}
                  @click=${() => {
                    if (sessionSummary?.latestSession) {
                      props.onOpenCrewSession(sessionSummary.latestSession.key);
                    }
                  }}
                >
                  ${icons.messageSquare}
                  <span>Open latest branch</span>
                </button>
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click=${() => props.onNavigate("dreams")}
                >
                  ${icons.book}
                  <span>Open memory</span>
                </button>
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click=${() => props.onCrewReset(crew.id)}
                >
                  ${icons.refresh}
                  <span>Reset slot</span>
                </button>
              </div>
            </div>
          </dialog>
        `;
      })}
      ${memoryShardDialogEntries.map(
        (entry) => html`
          <dialog
            id=${entry.dialogId}
            class="character-shell__crew-dialog character-shell__memory-dialog"
            @click=${(e: Event) => {
              const dialog = e.currentTarget as HTMLDialogElement;
              if (e.target === dialog) {
                dialog.close();
              }
            }}
          >
            <div class="character-shell__crew-dialog-panel character-shell__memory-dialog-panel">
              <div class="character-shell__crew-dialog-header">
                <div class="character-shell__crew-dialog-titlewrap">
                  <div class="character-shell__eyebrow">Nest Memory Browser</div>
                  <div class="character-shell__crew-dialog-title">${entry.fileName}</div>
                  <div class="character-shell__crew-summary">
                    ${entry.laneLabel} for ${entry.agentName}
                  </div>
                </div>
                <button
                  type="button"
                  class="btn btn--sm"
                  @click=${(e: Event) => {
                    (e.currentTarget as HTMLElement).closest("dialog")?.close();
                  }}
                >
                  Close
                </button>
              </div>

              <div class="character-shell__crew-dialog-body">
                <div class="character-shell__summary-grid">
                  <div class="character-shell__summary-card">
                    <strong>${entry.scopeLabel}</strong>
                    <span>Memory scope</span>
                  </div>
                  <div class="character-shell__summary-card">
                    <strong>${entry.agentName}</strong>
                    <span>Bound lobster</span>
                  </div>
                  <div class="character-shell__summary-card">
                    <strong>${entry.updatedLabel}</strong>
                    <span>Last shard sync</span>
                  </div>
                </div>

                <div class="character-shell__memory-panel">
                  <div class="character-shell__section-label">Shard routing</div>
                  <div class="character-shell__mission-list">
                    <div class="character-shell__mission-row">
                      <span class="character-shell__mission-label">Lane</span>
                      <strong>${entry.laneLabel}</strong>
                    </div>
                    <div class="character-shell__mission-row">
                      <span class="character-shell__mission-label">Relative file</span>
                      <strong>${entry.fileName}</strong>
                    </div>
                    <div class="character-shell__mission-row">
                      <span class="character-shell__mission-label">Workspace</span>
                      <strong>${entry.workspace ?? "No workspace path detected"}</strong>
                    </div>
                  </div>
                </div>

                <div class="character-shell__memory-panel">
                  <div class="character-shell__section-label">Shard preview</div>
                  <div class="character-shell__memory-preview">
                    ${entry.preview || "No preview text was extracted from this shard yet."}
                  </div>
                  ${entry.highlights.length > 0
                    ? html`
                        <div class="character-shell__memory-note-list">
                          ${entry.highlights.map(
                            (item) => html`<div class="character-shell__memory-note">${item}</div>`,
                          )}
                        </div>
                      `
                    : nothing}
                </div>

                <div class="character-shell__memory-panel">
                  <div class="character-shell__section-label">Shard content</div>
                  <pre class="character-shell__memory-shard-content">
${entry.content ||
                    "No shard content synced yet. Open the source file to inspect the latest state."}</pre
                  >
                </div>
              </div>

              <div class="character-shell__crew-dialog-footer">
                <button
                  type="button"
                  class="btn primary"
                  data-test-id=${`character-memory-open-source-${entry.key}`}
                  ?disabled=${!entry.agentId}
                  @click=${(e: Event) => {
                    props.onOpenMemoryFile(entry.agentId, entry.fileName);
                    (e.currentTarget as HTMLElement).closest("dialog")?.close();
                  }}
                >
                  ${icons.fileText}
                  <span>Open source file</span>
                </button>
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click=${() => props.onNavigate("dreams")}
                >
                  ${icons.book}
                  <span>Open dreams</span>
                </button>
              </div>
            </div>
          </dialog>
        `,
      )}
    </section>
  `;
}

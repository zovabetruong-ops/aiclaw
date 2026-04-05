const SETTINGS_KEY_PREFIX = "openclaw.control.settings.v1:";
const LEGACY_SETTINGS_KEY = "openclaw.control.settings.v1";
const LEGACY_TOKEN_SESSION_KEY = "openclaw.control.token.v1";
const TOKEN_SESSION_KEY_PREFIX = "openclaw.control.token.v1:";
const MAX_SCOPED_SESSION_ENTRIES = 10;

function settingsKeyForGateway(gatewayUrl: string): string {
  return `${SETTINGS_KEY_PREFIX}${normalizeGatewayTokenScope(gatewayUrl)}`;
}

type ScopedSessionSelection = {
  sessionKey: string;
  lastActiveSessionKey: string;
};

export const CHARACTER_CREW_ROLE_IDS = [
  "planner",
  "archivist",
  "scout",
  "forge",
  "verifier",
] as const;

export type CharacterCrewRoleId = (typeof CHARACTER_CREW_ROLE_IDS)[number];

export type CharacterCrewEntry = {
  agentId?: string;
  specialty?: string;
  mission?: string;
  roleKit?: string[];
};

export type CharacterCrewSettings = Partial<Record<CharacterCrewRoleId, CharacterCrewEntry>>;

export const DEFAULT_CHARACTER_COLLABORATION_FLOW = [
  "planner",
  "scout",
  "forge",
  "verifier",
  "archivist",
] as const satisfies readonly CharacterCrewRoleId[];

export type CharacterWorkspaceSettings = {
  objective?: string;
  sharedMemoryPolicy?: string;
  sharedCapabilities?: string[];
  handoffProtocol?: string;
  collaborationFlow?: CharacterCrewRoleId[];
};

export type CharacterMissionLeadRole = CharacterCrewRoleId | "auto";

export type CharacterMissionSettings = {
  brief?: string;
  successCriteria?: string;
  leadRole?: CharacterMissionLeadRole;
};

export type CharacterExecutionStageState = "pending" | "active" | "done" | "blocked";
export type CharacterExecutionStatus = "running" | "completed" | "blocked";

export type CharacterExecutionStage = {
  roleId: CharacterCrewRoleId;
  state: CharacterExecutionStageState;
  note?: string;
  updatedAt?: number;
};

export type CharacterExecutionSettings = {
  missionTitle?: string;
  successCriteria?: string;
  sessionKey?: string;
  leadRole?: CharacterCrewRoleId;
  leadAgentId?: string;
  status?: CharacterExecutionStatus;
  startedAt?: number;
  updatedAt?: number;
  lastActivityAt?: number;
  latestSignal?: string;
  assistantTurnsObserved?: number;
  toolCallsObserved?: number;
  stages?: CharacterExecutionStage[];
};

type PersistedUiSettings = Omit<UiSettings, "token" | "sessionKey" | "lastActiveSessionKey"> & {
  token?: never;
  sessionKey?: string;
  lastActiveSessionKey?: string;
  sessionsByGateway?: Record<string, ScopedSessionSelection>;
};

import { isSupportedLocale } from "../i18n/index.ts";
import { getSafeLocalStorage, getSafeSessionStorage } from "../local-storage.ts";
import { inferBasePathFromPathname, normalizeBasePath } from "./navigation.ts";
import { parseThemeSelection, type ThemeMode, type ThemeName } from "./theme.ts";

export const BORDER_RADIUS_STOPS = [0, 25, 50, 75, 100] as const;
export type BorderRadiusStop = (typeof BORDER_RADIUS_STOPS)[number];

function snapBorderRadius(value: number): BorderRadiusStop {
  let best: BorderRadiusStop = BORDER_RADIUS_STOPS[0];
  let bestDist = Math.abs(value - best);
  for (const stop of BORDER_RADIUS_STOPS) {
    const dist = Math.abs(value - stop);
    if (dist < bestDist) {
      best = stop;
      bestDist = dist;
    }
  }
  return best;
}

export type UiSettings = {
  gatewayUrl: string;
  token: string;
  sessionKey: string;
  lastActiveSessionKey: string;
  theme: ThemeName;
  themeMode: ThemeMode;
  chatFocusMode: boolean;
  chatShowThinking: boolean;
  chatShowToolCalls: boolean;
  splitRatio: number; // Sidebar split ratio (0.4 to 0.7, default 0.6)
  navCollapsed: boolean; // Collapsible sidebar state
  navWidth: number; // Sidebar width when expanded (240–400px)
  navGroupsCollapsed: Record<string, boolean>; // Which nav groups are collapsed
  borderRadius: number; // Corner roundness (0–100, default 50)
  characterCrew?: CharacterCrewSettings; // Saved crew role bindings for the character shell
  characterWorkspace?: CharacterWorkspaceSettings; // Shared workspace doctrine for the crew
  characterMission?: CharacterMissionSettings; // Draft mission composer state for the character shell
  characterExecution?: CharacterExecutionSettings; // Active execution deck state for the character shell
  locale?: string;
};

function normalizeCrewEntry(value: unknown): CharacterCrewEntry | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  const agentId = typeof record.agentId === "string" ? record.agentId.trim() : "";
  const specialty = typeof record.specialty === "string" ? record.specialty.trim() : "";
  const mission = typeof record.mission === "string" ? record.mission.trim() : "";
  const roleKit = normalizeWorkspaceCapabilities(record.roleKit);
  if (!agentId && !specialty && !mission && roleKit.length === 0) {
    return null;
  }
  return {
    ...(agentId ? { agentId } : {}),
    ...(specialty ? { specialty } : {}),
    ...(mission ? { mission } : {}),
    ...(roleKit.length > 0 ? { roleKit } : {}),
  };
}

export function normalizeCharacterCrewSettings(value: unknown): CharacterCrewSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const record = value as Record<string, unknown>;
  const output: CharacterCrewSettings = {};
  for (const roleId of CHARACTER_CREW_ROLE_IDS) {
    const entry = normalizeCrewEntry(record[roleId]);
    if (entry) {
      output[roleId] = entry;
    }
  }
  return output;
}

function normalizeWorkspaceText(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function normalizeWorkspaceCapabilities(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const seen = new Set<string>();
  const output: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") {
      continue;
    }
    const trimmed = entry.trim();
    if (!trimmed) {
      continue;
    }
    const key = trimmed.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    output.push(trimmed);
  }
  return output;
}

function normalizeWorkspaceFlow(value: unknown): CharacterCrewRoleId[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const seen = new Set<CharacterCrewRoleId>();
  const output: CharacterCrewRoleId[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") {
      continue;
    }
    const normalized = entry.trim() as CharacterCrewRoleId;
    if (!CHARACTER_CREW_ROLE_IDS.includes(normalized) || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    output.push(normalized);
  }
  return output;
}

export function normalizeCharacterWorkspaceSettings(value: unknown): CharacterWorkspaceSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const record = value as Record<string, unknown>;
  const objective = normalizeWorkspaceText(record.objective);
  const sharedMemoryPolicy = normalizeWorkspaceText(record.sharedMemoryPolicy);
  const sharedCapabilities = normalizeWorkspaceCapabilities(record.sharedCapabilities);
  const handoffProtocol = normalizeWorkspaceText(record.handoffProtocol);
  const collaborationFlow = normalizeWorkspaceFlow(record.collaborationFlow);
  return {
    ...(objective ? { objective } : {}),
    ...(sharedMemoryPolicy ? { sharedMemoryPolicy } : {}),
    ...(sharedCapabilities.length > 0 ? { sharedCapabilities } : {}),
    ...(handoffProtocol ? { handoffProtocol } : {}),
    ...(collaborationFlow.length > 0 ? { collaborationFlow } : {}),
  };
}

export function normalizeCharacterMissionSettings(value: unknown): CharacterMissionSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const record = value as Record<string, unknown>;
  const brief = normalizeWorkspaceText(record.brief);
  const successCriteria = normalizeWorkspaceText(record.successCriteria);
  const leadRoleRaw = normalizeWorkspaceText(record.leadRole);
  const leadRole =
    leadRoleRaw === "auto" ||
    (leadRoleRaw && CHARACTER_CREW_ROLE_IDS.includes(leadRoleRaw as CharacterCrewRoleId))
      ? (leadRoleRaw as CharacterMissionLeadRole)
      : undefined;
  return {
    ...(brief ? { brief } : {}),
    ...(successCriteria ? { successCriteria } : {}),
    ...(leadRole ? { leadRole } : {}),
  };
}

function normalizeExecutionStageState(value: unknown): CharacterExecutionStageState | undefined {
  return value === "pending" || value === "active" || value === "done" || value === "blocked"
    ? value
    : undefined;
}

function normalizeExecutionStatus(value: unknown): CharacterExecutionStatus | undefined {
  return value === "running" || value === "completed" || value === "blocked" ? value : undefined;
}

function normalizeExecutionTimestamp(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;
}

function normalizeExecutionCounter(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : undefined;
}

function normalizeCharacterExecutionStages(value: unknown): CharacterExecutionStage[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const seen = new Set<CharacterCrewRoleId>();
  const output: CharacterExecutionStage[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      continue;
    }
    const record = entry as Record<string, unknown>;
    const roleId = normalizeWorkspaceText(record.roleId) as CharacterCrewRoleId | undefined;
    const state = normalizeExecutionStageState(record.state);
    const note = normalizeWorkspaceText(record.note);
    const updatedAt = normalizeExecutionTimestamp(record.updatedAt);
    if (!roleId || !CHARACTER_CREW_ROLE_IDS.includes(roleId) || !state || seen.has(roleId)) {
      continue;
    }
    seen.add(roleId);
    output.push({
      roleId,
      state,
      ...(note ? { note } : {}),
      ...(updatedAt ? { updatedAt } : {}),
    });
  }
  return output;
}

export function normalizeCharacterExecutionSettings(value: unknown): CharacterExecutionSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const record = value as Record<string, unknown>;
  const missionTitle = normalizeWorkspaceText(record.missionTitle);
  const successCriteria = normalizeWorkspaceText(record.successCriteria);
  const sessionKey = normalizeWorkspaceText(record.sessionKey);
  const leadRole = normalizeWorkspaceText(record.leadRole) as CharacterCrewRoleId | undefined;
  const leadAgentId = normalizeWorkspaceText(record.leadAgentId);
  const status = normalizeExecutionStatus(record.status);
  const startedAt = normalizeExecutionTimestamp(record.startedAt);
  const updatedAt = normalizeExecutionTimestamp(record.updatedAt);
  const lastActivityAt = normalizeExecutionTimestamp(record.lastActivityAt);
  const latestSignal = normalizeWorkspaceText(record.latestSignal);
  const assistantTurnsObserved = normalizeExecutionCounter(record.assistantTurnsObserved);
  const toolCallsObserved = normalizeExecutionCounter(record.toolCallsObserved);
  const stages = normalizeCharacterExecutionStages(record.stages);
  return {
    ...(missionTitle ? { missionTitle } : {}),
    ...(successCriteria ? { successCriteria } : {}),
    ...(sessionKey ? { sessionKey } : {}),
    ...(leadRole && CHARACTER_CREW_ROLE_IDS.includes(leadRole) ? { leadRole } : {}),
    ...(leadAgentId ? { leadAgentId } : {}),
    ...(status ? { status } : {}),
    ...(startedAt ? { startedAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
    ...(lastActivityAt ? { lastActivityAt } : {}),
    ...(latestSignal ? { latestSignal } : {}),
    ...(assistantTurnsObserved != null ? { assistantTurnsObserved } : {}),
    ...(toolCallsObserved != null ? { toolCallsObserved } : {}),
    ...(stages.length > 0 ? { stages } : {}),
  };
}

function isViteDevPage(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  return Boolean(document.querySelector('script[src*="/@vite/client"]'));
}

function formatHostWithPort(hostname: string, port: string): string {
  const normalizedHost = hostname.includes(":") ? `[${hostname}]` : hostname;
  return `${normalizedHost}:${port}`;
}

function deriveDefaultGatewayUrl(): { pageUrl: string; effectiveUrl: string } {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const configured =
    typeof window !== "undefined" &&
    typeof window.__OPENCLAW_CONTROL_UI_BASE_PATH__ === "string" &&
    window.__OPENCLAW_CONTROL_UI_BASE_PATH__.trim();
  const basePath = configured
    ? normalizeBasePath(configured)
    : inferBasePathFromPathname(location.pathname);
  const pageUrl = `${proto}://${location.host}${basePath}`;
  if (!isViteDevPage()) {
    return { pageUrl, effectiveUrl: pageUrl };
  }
  const effectiveUrl = `${proto}://${formatHostWithPort(location.hostname, "18789")}`;
  return { pageUrl, effectiveUrl };
}

function getSessionStorage(): Storage | null {
  return getSafeSessionStorage();
}

function normalizeGatewayTokenScope(gatewayUrl: string): string {
  const trimmed = gatewayUrl.trim();
  if (!trimmed) {
    return "default";
  }
  try {
    const base =
      typeof location !== "undefined"
        ? `${location.protocol}//${location.host}${location.pathname || "/"}`
        : undefined;
    const parsed = base ? new URL(trimmed, base) : new URL(trimmed);
    const pathname =
      parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/+$/, "") || parsed.pathname;
    return `${parsed.protocol}//${parsed.host}${pathname}`;
  } catch {
    return trimmed;
  }
}

function tokenSessionKeyForGateway(gatewayUrl: string): string {
  return `${TOKEN_SESSION_KEY_PREFIX}${normalizeGatewayTokenScope(gatewayUrl)}`;
}

function resolveScopedSessionSelection(
  gatewayUrl: string,
  parsed: PersistedUiSettings,
  defaults: UiSettings,
): ScopedSessionSelection {
  const scope = normalizeGatewayTokenScope(gatewayUrl);
  const scoped = parsed.sessionsByGateway?.[scope];
  if (
    scoped &&
    typeof scoped.sessionKey === "string" &&
    scoped.sessionKey.trim() &&
    typeof scoped.lastActiveSessionKey === "string" &&
    scoped.lastActiveSessionKey.trim()
  ) {
    return {
      sessionKey: scoped.sessionKey.trim(),
      lastActiveSessionKey: scoped.lastActiveSessionKey.trim(),
    };
  }

  const legacySessionKey =
    typeof parsed.sessionKey === "string" && parsed.sessionKey.trim()
      ? parsed.sessionKey.trim()
      : defaults.sessionKey;
  const legacyLastActiveSessionKey =
    typeof parsed.lastActiveSessionKey === "string" && parsed.lastActiveSessionKey.trim()
      ? parsed.lastActiveSessionKey.trim()
      : legacySessionKey || defaults.lastActiveSessionKey;

  return {
    sessionKey: legacySessionKey,
    lastActiveSessionKey: legacyLastActiveSessionKey,
  };
}

function loadSessionToken(gatewayUrl: string): string {
  try {
    const storage = getSessionStorage();
    if (!storage) {
      return "";
    }
    storage.removeItem(LEGACY_TOKEN_SESSION_KEY);
    const token = storage.getItem(tokenSessionKeyForGateway(gatewayUrl)) ?? "";
    return token.trim();
  } catch {
    return "";
  }
}

function persistSessionToken(gatewayUrl: string, token: string) {
  try {
    const storage = getSessionStorage();
    if (!storage) {
      return;
    }
    storage.removeItem(LEGACY_TOKEN_SESSION_KEY);
    const key = tokenSessionKeyForGateway(gatewayUrl);
    const normalized = token.trim();
    if (normalized) {
      storage.setItem(key, normalized);
      return;
    }
    storage.removeItem(key);
  } catch {
    // best-effort
  }
}

export function loadSettings(): UiSettings {
  const { pageUrl: pageDerivedUrl, effectiveUrl: defaultUrl } = deriveDefaultGatewayUrl();
  const storage = getSafeLocalStorage();

  const defaults: UiSettings = {
    gatewayUrl: defaultUrl,
    token: loadSessionToken(defaultUrl),
    sessionKey: "main",
    lastActiveSessionKey: "main",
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
    characterCrew: {},
    characterWorkspace: {},
    characterMission: {},
    characterExecution: {},
  };

  try {
    // First check for legacy key (no scope), then check for scoped key
    const scopedKey = settingsKeyForGateway(defaults.gatewayUrl);
    const raw =
      storage?.getItem(scopedKey) ??
      storage?.getItem(SETTINGS_KEY_PREFIX + "default") ??
      storage?.getItem(LEGACY_SETTINGS_KEY);
    if (!raw) {
      return defaults;
    }
    const parsed = JSON.parse(raw) as PersistedUiSettings;
    const parsedGatewayUrl =
      typeof parsed.gatewayUrl === "string" && parsed.gatewayUrl.trim()
        ? parsed.gatewayUrl.trim()
        : defaults.gatewayUrl;
    const gatewayUrl = parsedGatewayUrl === pageDerivedUrl ? defaultUrl : parsedGatewayUrl;
    const scopedSessionSelection = resolveScopedSessionSelection(gatewayUrl, parsed, defaults);
    const { theme, mode } = parseThemeSelection(
      (parsed as { theme?: unknown }).theme,
      (parsed as { themeMode?: unknown }).themeMode,
    );
    const settings = {
      gatewayUrl,
      // Gateway auth is intentionally in-memory only; scrub any legacy persisted token on load.
      token: loadSessionToken(gatewayUrl),
      sessionKey: scopedSessionSelection.sessionKey,
      lastActiveSessionKey: scopedSessionSelection.lastActiveSessionKey,
      theme,
      themeMode: mode,
      chatFocusMode:
        typeof parsed.chatFocusMode === "boolean" ? parsed.chatFocusMode : defaults.chatFocusMode,
      chatShowThinking:
        typeof parsed.chatShowThinking === "boolean"
          ? parsed.chatShowThinking
          : defaults.chatShowThinking,
      chatShowToolCalls:
        typeof parsed.chatShowToolCalls === "boolean"
          ? parsed.chatShowToolCalls
          : defaults.chatShowToolCalls,
      splitRatio:
        typeof parsed.splitRatio === "number" &&
        parsed.splitRatio >= 0.4 &&
        parsed.splitRatio <= 0.7
          ? parsed.splitRatio
          : defaults.splitRatio,
      navCollapsed:
        typeof parsed.navCollapsed === "boolean" ? parsed.navCollapsed : defaults.navCollapsed,
      navWidth:
        typeof parsed.navWidth === "number" && parsed.navWidth >= 200 && parsed.navWidth <= 400
          ? parsed.navWidth
          : defaults.navWidth,
      navGroupsCollapsed:
        typeof parsed.navGroupsCollapsed === "object" && parsed.navGroupsCollapsed !== null
          ? parsed.navGroupsCollapsed
          : defaults.navGroupsCollapsed,
      borderRadius:
        typeof parsed.borderRadius === "number" &&
        parsed.borderRadius >= 0 &&
        parsed.borderRadius <= 100
          ? snapBorderRadius(parsed.borderRadius)
          : defaults.borderRadius,
      characterCrew: normalizeCharacterCrewSettings(
        (parsed as { characterCrew?: unknown }).characterCrew,
      ),
      characterWorkspace: normalizeCharacterWorkspaceSettings(
        (parsed as { characterWorkspace?: unknown }).characterWorkspace,
      ),
      characterMission: normalizeCharacterMissionSettings(
        (parsed as { characterMission?: unknown }).characterMission,
      ),
      characterExecution: normalizeCharacterExecutionSettings(
        (parsed as { characterExecution?: unknown }).characterExecution,
      ),
      locale: isSupportedLocale(parsed.locale) ? parsed.locale : undefined,
    };
    if ("token" in parsed) {
      persistSettings(settings);
    }
    return settings;
  } catch {
    return defaults;
  }
}

export function saveSettings(next: UiSettings) {
  persistSettings(next);
}

function persistSettings(next: UiSettings) {
  persistSessionToken(next.gatewayUrl, next.token);
  const storage = getSafeLocalStorage();
  const scope = normalizeGatewayTokenScope(next.gatewayUrl);
  const scopedKey = settingsKeyForGateway(next.gatewayUrl);
  let existingSessionsByGateway: Record<string, ScopedSessionSelection> = {};
  try {
    // Try to migrate from legacy key or other scopes
    const raw =
      storage?.getItem(scopedKey) ??
      storage?.getItem(SETTINGS_KEY_PREFIX + "default") ??
      storage?.getItem("openclaw.control.settings.v1");
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedUiSettings;
      if (parsed.sessionsByGateway && typeof parsed.sessionsByGateway === "object") {
        existingSessionsByGateway = parsed.sessionsByGateway;
      }
    }
  } catch {
    // best-effort
  }
  const sessionsByGateway = Object.fromEntries(
    [
      ...Object.entries(existingSessionsByGateway).filter(([key]) => key !== scope),
      [
        scope,
        {
          sessionKey: next.sessionKey,
          lastActiveSessionKey: next.lastActiveSessionKey,
        },
      ],
    ].slice(-MAX_SCOPED_SESSION_ENTRIES),
  );
  const persisted: PersistedUiSettings = {
    gatewayUrl: next.gatewayUrl,
    theme: next.theme,
    themeMode: next.themeMode,
    chatFocusMode: next.chatFocusMode,
    chatShowThinking: next.chatShowThinking,
    chatShowToolCalls: next.chatShowToolCalls,
    splitRatio: next.splitRatio,
    navCollapsed: next.navCollapsed,
    navWidth: next.navWidth,
    navGroupsCollapsed: next.navGroupsCollapsed,
    borderRadius: next.borderRadius,
    sessionsByGateway,
    ...(Object.keys(normalizeCharacterCrewSettings(next.characterCrew)).length > 0
      ? { characterCrew: normalizeCharacterCrewSettings(next.characterCrew) }
      : {}),
    ...(Object.keys(normalizeCharacterWorkspaceSettings(next.characterWorkspace)).length > 0
      ? { characterWorkspace: normalizeCharacterWorkspaceSettings(next.characterWorkspace) }
      : {}),
    ...(Object.keys(normalizeCharacterMissionSettings(next.characterMission)).length > 0
      ? { characterMission: normalizeCharacterMissionSettings(next.characterMission) }
      : {}),
    ...(Object.keys(normalizeCharacterExecutionSettings(next.characterExecution)).length > 0
      ? { characterExecution: normalizeCharacterExecutionSettings(next.characterExecution) }
      : {}),
    ...(next.locale ? { locale: next.locale } : {}),
  };
  const serialized = JSON.stringify(persisted);
  try {
    storage?.setItem(scopedKey, serialized);
    storage?.setItem(LEGACY_SETTINGS_KEY, serialized);
  } catch {
    // best-effort — quota exceeded or security restrictions should not
    // prevent in-memory settings and visual updates from being applied
  }
}

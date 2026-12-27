import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { writeSync } from "node:fs";
import type { SelectItem } from "@earendil-works/pi-tui";

import {
  hasBehavioralGuidelinesInsertionMarker,
  injectBehavioralGuidelines,
  loadBehavioralGuidelineRegistry,
  type BehavioralGuidelineRegistry,
} from "./behavioral-guidelines.ts";
import { loadProfilesConfig } from "./profile-config.ts";
import {
  getKnownSkillNames,
  getKnownSkillNamesFromLoadedSkills,
  getLoadedProjectSkillPath,
  mergeKnownSkillNames,
  summarizeProfile,
} from "./profile-discovery.ts";
import { createProfilePolicy, normalizeSkillSelector, PROFILE_WILDCARD, type ProfileDefinition, type ProfilePolicy } from "./profile-policy.ts";
import {
  loadProfileKnownAgentNames,
  loadProfileKnownMcpServerNames,
  loadProfileKnownPromptNames,
  loadProfileKnownSkillNames,
  readPersistedProfileName,
  syncBaseSystemResources,
  syncProfileResources,
  writePersistedProfileName,
} from "./profile-sync.ts";

export type ProfileSelectionSource = "process" | "flag" | "persisted" | "session" | "default";

export interface ResolvedProfileSelection {
  name?: string;
  source?: ProfileSelectionSource;
  error?: string;
}

// Pi re-imports extensions on /reload (jiti moduleCache: false) and on /new,
// so module state is lost. globalThis survives in the same Node process and,
// unlike the shared .pi/.local/profile-state.json, it is not shared with other
// Pi processes or inherited by child processes. Keyed by cwd for in-process
// sessions that run in another project.
const PROCESS_PROFILE_KEY = Symbol.for("pi-starter-kit.profile.process-selection");

function getProcessProfiles(): Map<string, string> {
  const store = globalThis as typeof globalThis & { [PROCESS_PROFILE_KEY]?: Map<string, string> };
  store[PROCESS_PROFILE_KEY] ??= new Map();
  return store[PROCESS_PROFILE_KEY];
}

export function readProcessProfileName(cwd: string): string | undefined {
  return getProcessProfiles().get(cwd);
}

export function writeProcessProfileName(cwd: string, name: string | undefined): void {
  if (name) {
    getProcessProfiles().set(cwd, name);
  } else {
    getProcessProfiles().delete(cwd);
  }
}

export interface SkillCommandEvaluation {
  isSkillCommand: boolean;
  skillName?: string;
  allowed?: boolean;
}

export interface McpRequestEvaluation {
  blocked: boolean;
  server?: string;
}

export function resolveSelectedProfile(input: {
  processProfile?: string;
  flagProfile?: string;
  persistedProfile?: string;
  restoredProfile?: string;
  defaultProfile?: string;
  availableProfiles: string[];
}): ResolvedProfileSelection {
  const availableProfiles = new Set(input.availableProfiles);
  const candidates: Array<{ name?: string; source: ProfileSelectionSource }> = [
    { name: input.processProfile, source: "process" },
    { name: input.flagProfile, source: "flag" },
    { name: input.persistedProfile, source: "persisted" },
    { name: input.restoredProfile, source: "session" },
    { name: input.defaultProfile, source: "default" },
  ];

  for (const candidate of candidates) {
    if (!candidate.name) {
      continue;
    }

    if (!availableProfiles.has(candidate.name)) {
      // A profile removed while this process runs should not block reloads.
      if (candidate.source === "process") {
        continue;
      }
      return {
        source: candidate.source,
        error: `Profile "${candidate.name}" is not defined`,
      };
    }

    return candidate;
  }

  return {};
}

export function evaluateSkillCommand(
  text: string,
  policy?: ProfilePolicy,
  getSkillPath?: (skillName: string) => string | undefined,
): SkillCommandEvaluation {
  const match = text.match(/^\s*\/skill:([^\s]+)/);
  if (!match) {
    return { isSkillCommand: false };
  }

  const skillName = match[1];
  return {
    isSkillCommand: true,
    skillName,
    allowed: policy ? policy.isSkillAllowed(skillName, getSkillPath?.(skillName)) : true,
  };
}

export function isBlockedMcpRequest(input: { connect?: unknown; server?: unknown }, policy?: ProfilePolicy): McpRequestEvaluation {
  if (!policy) {
    return { blocked: false };
  }

  if (typeof input.connect === "string" && !policy.isMcpServerAllowed(input.connect)) {
    return { blocked: true, server: input.connect };
  }

  if (typeof input.server === "string" && !policy.isMcpServerAllowed(input.server)) {
    return { blocked: true, server: input.server };
  }

  return { blocked: false };
}

/** Without an `agent` argument the Agent tool spawns general-purpose, even when that agent is hidden. */
export function isBlockedAgentRequest(input: { agent?: unknown }, policy?: ProfilePolicy): { blocked: boolean; agent: string } {
  const agent = typeof input.agent === "string" && input.agent ? input.agent : "general-purpose";
  return { blocked: policy ? !policy.isAgentAllowed(agent) : false, agent };
}

export function filterMcpResultText(text: string, disallowedServers: string[]): string {
  let filtered = text;
  for (const server of disallowedServers) {
    filtered = filtered.replaceAll(server, "[blocked-server]");
  }
  return filtered;
}

export function buildProfilePrompt(
  profileName: string,
  profile: ProfileDefinition,
  mode: "detailed" | "compact" = "detailed",
): string {
  if (mode === "compact") {
    return [
      `Active profile: ${profileName}.`,
      "Profile-based startup filtering is enabled for prompts, skills, and MCP servers.",
      "Use only the resources that are currently loaded in this session.",
    ].join("\n");
  }

  const lines = [`Active profile: ${profileName}. Follow these restrictions.`];

  if (profile.alwaysSkills?.length) {
    lines.push(`Always allowed skills (unless explicitly disabled by path): ${profile.alwaysSkills.join(", ")}.`);
  }
  if (profile.skillsEnable?.length) {
    lines.push(`Allowed skills: ${profile.skillsEnable.join(", ")}.`);
  }
  if (profile.skillsDisable?.length) {
    lines.push(`Disallowed skills: ${profile.skillsDisable.join(", ")}.`);
  }
  if (profile.promptsEnable?.length) {
    lines.push(`Allowed prompts: ${profile.promptsEnable.join(", ")}.`);
  }
  if (profile.promptsDisable?.length) {
    lines.push(`Disallowed prompts: ${profile.promptsDisable.join(", ")}.`);
  }
  if (profile.mcpServersEnable?.length) {
    lines.push(`Allowed MCP servers: ${profile.mcpServersEnable.join(", ")}.`);
  }
  if (profile.mcpServersDisable?.length) {
    lines.push(`Disallowed MCP servers: ${profile.mcpServersDisable.join(", ")}.`);
  }

  lines.push("Exact skill path exclusions override always-allowed skills. Do not use disallowed prompts, skills, or MCP servers.");
  return lines.join("\n");
}

export function validateProfileReferences(
  profile: ProfileDefinition,
  knownSkills: string[],
  knownPrompts: string[],
  knownServers: string[],
  knownAgents: string[] = [],
): string[] {
  const warnings: string[] = [];
  const knownSkillSet = new Set(knownSkills);
  const knownPromptSet = new Set(knownPrompts);
  const knownServerSet = new Set(knownServers);
  const shouldValidateSkills = knownSkillSet.size > 0;
  const shouldValidatePrompts = knownPromptSet.size > 0;

  if (shouldValidateSkills) {
    for (const raw of [...(profile.skillsEnable ?? []), ...(profile.skillsDisable ?? [])]) {
      const skill = normalizeSkillSelector(raw);
      // Path-based entries (e.g. "skills/taste-skill/image-to-code") disambiguate
      // same-name project skills when startup filters are generated.
      if (skill !== PROFILE_WILDCARD && !skill.includes("/") && !knownSkillSet.has(skill)) {
        warnings.push(`Unknown skill: ${skill}`);
      }
    }
  }
  if (shouldValidatePrompts) {
    for (const raw of [...(profile.promptsEnable ?? []), ...(profile.promptsDisable ?? [])]) {
      const prompt = raw.startsWith("-") ? raw.slice(1) : raw;
      if (prompt !== PROFILE_WILDCARD && !prompt.includes("/") && !knownPromptSet.has(prompt)) {
        warnings.push(`Unknown prompt: ${prompt}`);
      }
    }
  }

  for (const server of [...(profile.mcpServersEnable ?? []), ...(profile.mcpServersDisable ?? [])]) {
    if (server !== PROFILE_WILDCARD && !knownServerSet.has(server)) {
      warnings.push(`Unknown MCP server: ${server}`);
    }
  }

  if (knownAgents.length > 0) {
    const knownAgentSet = new Set(knownAgents.map((name) => name.toLowerCase()));
    for (const agent of [...(profile.agentsEnable ?? []), ...(profile.agentsDisable ?? [])]) {
      if (agent !== PROFILE_WILDCARD && !knownAgentSet.has(agent.toLowerCase())) {
        warnings.push(`Unknown agent: ${agent}`);
      }
    }
  }

  return [...new Set(warnings)];
}

function formatList(values: string[] | undefined, emptyText = "none"): string {
  return values?.length ? values.join(", ") : emptyText;
}

export function buildProfileExplanation(input: {
  activeProfileName?: string;
  activeProfile?: ProfileDefinition;
  knownSkills: string[];
  knownPrompts: string[];
  knownMcpServers: string[];
  knownAgents?: string[];
  resourcesRequireReload: boolean;
}): string {
  if (!input.activeProfileName || !input.activeProfile) {
    return "No active profile.";
  }

  const warnings = validateProfileReferences(
    input.activeProfile,
    input.knownSkills,
    input.knownPrompts,
    input.knownMcpServers,
    input.knownAgents,
  );
  const lines = [
    `Active profile: ${input.activeProfileName}`,
    `Always enabled skills: ${formatList(input.activeProfile.alwaysSkills)}`,
    `Skills enabled: ${formatList(input.activeProfile.skillsEnable, "all unless disabled")}`,
    `Skills disabled: ${formatList(input.activeProfile.skillsDisable)}`,
    `Prompts enabled: ${formatList(input.activeProfile.promptsEnable, "all unless disabled")}`,
    `Prompts disabled: ${formatList(input.activeProfile.promptsDisable)}`,
    `Agents enabled: ${formatList(input.activeProfile.agentsEnable, "all unless disabled")}`,
    `Agents disabled: ${formatList(input.activeProfile.agentsDisable)}`,
    `MCP servers enabled: ${formatList(input.activeProfile.mcpServersEnable, "all unless disabled")}`,
    `MCP servers disabled: ${formatList(input.activeProfile.mcpServersDisable)}`,
    `Behavioral guidelines: ${input.activeProfile.extensionState?.behavioralGuidelines?.enabled === false ? "off" : "on"}`,
    "Rule: exact skill path disables win first, then always enabled skills; otherwise disable wins; non-empty enable list allow-lists; * means all.",
  ];

  if (input.resourcesRequireReload) {
    lines.push("Reload needed: startup resource filters changed. Run /reload.");
  }

  if (warnings.length > 0) {
    lines.push(`Warnings: ${warnings.join("; ")}`);
  }

  return lines.join("\n");
}

function getDisallowedServers(profile?: ProfileDefinition): string[] {
  return (profile?.mcpServersDisable ?? []).filter((server) => server !== PROFILE_WILDCARD);
}

function getDirectMcpToolNames(toolNames: string[], knownServers: string[]): string[] {
  const prefixes = knownServers.flatMap((serverName) => {
    const normalized = serverName.replace(/-/g, "_");
    const shortened = serverName.replace(/-?mcp$/i, "").replace(/-/g, "_") || "mcp";
    return [`${normalized}_`, `${shortened}_`];
  });

  return toolNames.filter((toolName) => prefixes.some((prefix) => toolName.startsWith(prefix)));
}

function findRestoredProfileName(ctx: ExtensionContext): string | undefined {
  const entries = ctx.sessionManager.getEntries();
  const profileEntry = entries
    .filter((entry: { type: string; customType?: string }) => entry.type === "custom" && entry.customType === "profile-state")
    .pop() as { data?: { name?: string } } | undefined;

  return profileEntry?.data?.name;
}

function updateStatus(ctx: ExtensionContext, profileName?: string): void {
  if (!profileName) {
    ctx.ui.setStatus("profile", undefined);
    return;
  }

  ctx.ui.setStatus("profile", ctx.ui.theme.fg("accent", `profile:${profileName}`));
}

function notifyValidationWarnings(
  ctx: ExtensionContext,
  profileName: string,
  profile: ProfileDefinition,
  knownSkills: string[],
  knownPrompts: string[],
  knownServers: string[],
  knownAgents: string[] = [],
): void {
  const warnings = validateProfileReferences(profile, knownSkills, knownPrompts, knownServers, knownAgents);
  if (warnings.length > 0) {
    ctx.ui.notify(`Profile "${profileName}" warnings:\n${warnings.join("\n")}`, "warning");
  }
}

/**
 * Notify only prompt/MCP warnings at `session_start` / profile-switch time.
 *
 * Skill validation is deferred to `before_agent_start` where the full
 * loaded-skills list (`event.systemPromptOptions.skills`, same source as
 * `prompt-skills.ts` and `skills-instructions-rewriter.ts`) is available.
 * `pi.getCommands()` + `.pi/skills` scan at `session_start` misses
 * extension/package-provided skills such as `gpt-image` from
 * `pi-codex-image-gen` (`.pi/git/...`), causing false
 * `Unknown skill: gpt-image` warnings for profiles like `imagegen`.
 */
function notifyNonSkillValidationWarnings(
  ctx: ExtensionContext,
  profileName: string,
  profile: ProfileDefinition,
  knownSkills: string[],
  knownPrompts: string[],
  knownServers: string[],
  knownAgents: string[] = [],
): void {
  const warnings = validateProfileReferences(profile, knownSkills, knownPrompts, knownServers, knownAgents).filter(
    (warning) => !warning.startsWith("Unknown skill:"),
  );
  if (warnings.length > 0) {
    ctx.ui.notify(`Profile "${profileName}" warnings:\n${warnings.join("\n")}`, "warning");
  }
}

function readLoadedSkillNamesFromCommandContext(ctx: unknown): string[] {
  try {
    const getOptions = (ctx as { getSystemPromptOptions?: () => { skills?: unknown } })?.getSystemPromptOptions;
    if (typeof getOptions !== "function") {
      return [];
    }
    const skills = (getOptions.call(ctx) as { skills?: unknown })?.skills;
    return getKnownSkillNamesFromLoadedSkills(skills as Parameters<typeof getKnownSkillNamesFromLoadedSkills>[0]);
  } catch {
    return [];
  }
}

export default function profileExtension(pi: ExtensionAPI): void {
  const state: {
    profiles: Record<string, ProfileDefinition>;
    knownSkills: string[];
    knownPrompts: string[];
    knownMcpServers: string[];
    knownAgents: string[];
    activeProfileName?: string;
    activeProfile?: ProfileDefinition;
    activePolicy?: ProfilePolicy;
    warnedAboutDirectMcpTools: boolean;
    warnedAboutMissingGuidelinesMarker: boolean;
    resourcesRequireReload: boolean;
    lastSkillValidationKey?: string;
    behavioralGuidelineRegistry?: BehavioralGuidelineRegistry;
  } = {
    profiles: {},
    knownSkills: [],
    knownPrompts: [],
    knownMcpServers: [],
    knownAgents: [],
    warnedAboutDirectMcpTools: false,
    warnedAboutMissingGuidelinesMarker: false,
    resourcesRequireReload: false,
    lastSkillValidationKey: undefined,
  };

  function setActiveProfile(name: string | undefined, ctx: ExtensionContext): void {
    if (!name) {
      state.activeProfileName = undefined;
      state.activeProfile = undefined;
      state.activePolicy = undefined;
      updateStatus(ctx, undefined);
      return;
    }

    const profile = state.profiles[name];
    if (!profile) {
      return;
    }

    state.activeProfileName = name;
    state.activeProfile = profile;
    state.activePolicy = createProfilePolicy(profile);
    state.knownSkills = [...new Set([...state.knownSkills, ...getKnownSkillNames(pi.getCommands())])].sort((a, b) =>
      a.localeCompare(b),
    );
    state.lastSkillValidationKey = undefined;
    updateStatus(ctx, name);
    // Defer skill warnings to before_agent_start (full loaded-skills list).
    // Warn about prompts/MCP immediately since those known-lists are complete.
    notifyNonSkillValidationWarnings(ctx, name, profile, state.knownSkills, state.knownPrompts, state.knownMcpServers, state.knownAgents);
  }

  function persistProfileState(cwd?: string): void {
    if (!state.activeProfileName) {
      return;
    }

    pi.appendEntry("profile-state", { name: state.activeProfileName });

    if (cwd) {
      writeProcessProfileName(cwd, state.activeProfileName);
      writePersistedProfileName(cwd, state.activeProfileName);
    }
  }

  pi.registerFlag("profile", {
    description: "Profile configuration to use",
    type: "string",
  });

  pi.registerFlag("sync-profile-system", {
    description: "Sync .pi/settings.base.json, .pi/mcp.base.json, and .pi/agents-base into runtime .pi config files",
    type: "boolean",
    default: false,
  });

  pi.registerCommand("profile", {
    description: "Switch active profile",
    handler: async (args, ctx) => {
      const input = args?.trim();
      const profileNames = Object.keys(state.profiles).sort();

      if (profileNames.length === 0) {
        ctx.ui.notify("No profiles defined in .pi/profiles.json", "warning");
        return;
      }

      if (input) {
        if (input === "explain") {
          // Command context exposes the full loaded-skills list (including
          // extension/package skills like gpt-image). Merge it so explain
          // does not false-positive on skills missing from the
          // session_start snapshot.
          const loadedSkillNames = readLoadedSkillNamesFromCommandContext(ctx);
          if (loadedSkillNames.length > 0) {
            state.knownSkills = mergeKnownSkillNames(state.knownSkills, loadedSkillNames);
          }
          ctx.ui.notify(
            buildProfileExplanation({
              activeProfileName: state.activeProfileName,
              activeProfile: state.activeProfile,
              knownSkills: state.knownSkills,
              knownPrompts: state.knownPrompts,
              knownMcpServers: state.knownMcpServers,
              knownAgents: state.knownAgents,
              resourcesRequireReload: state.resourcesRequireReload,
            }),
            "info",
          );
          return;
        }

        if (!state.profiles[input]) {
          ctx.ui.notify(`Unknown profile "${input}". Available: ${profileNames.join(", ")}`, "error");
          return;
        }

        setActiveProfile(input, ctx);
        persistProfileState(ctx.cwd);
        if (state.activeProfile) {
          syncProfileResources(ctx.cwd, input, state.activeProfile);
        }
        ctx.ui.notify(`Profile "${input}" activated. Reloading to apply startup resource filtering.`, "info");
        await ctx.reload();
        return;
      }

      const [{ DynamicBorder }, { Container, SelectList, Text }] = await Promise.all([
        import("@earendil-works/pi-coding-agent"),
        import("@earendil-works/pi-tui"),
      ]);
      const activeName = state.activeProfileName;
      const items: SelectItem[] = profileNames.map((name) => {
        const isActive = name === activeName;
        const label = isActive ? `${name} (active)` : name;
        return {
          value: name,
          label,
          description: summarizeProfile(name, state.profiles[name]),
        };
      });

      const selected = await ctx.ui.custom<string | null>((tui, theme, _kb, done) => {
        const container = new Container();
        container.addChild(new DynamicBorder((s: string) => theme.fg("accent", s)));

        container.addChild(new Text(theme.fg("accent", theme.bold("Select Profile")), 1, 0));

        const selectList = new SelectList(items, Math.min(items.length, 10), {
          selectedPrefix: (t) => theme.fg("accent", t),
          selectedText: (t) => theme.fg("accent", t),
          description: (t) => theme.fg("muted", t),
          scrollInfo: (t) => theme.fg("dim", t),
          noMatch: (t) => theme.fg("warning", t),
        });

        let filter = "";

        selectList.onSelect = (item) => done(item.value);
        selectList.onCancel = () => done(null);

        container.addChild(selectList);

        container.addChild(new Text(theme.fg("dim", "type to filter · ↑↓ navigate · enter select · esc cancel"), 1, 0));

        container.addChild(new DynamicBorder((s: string) => theme.fg("accent", s)));

        return {
          render: (w) => container.render(w),
          invalidate: () => container.invalidate(),
          handleInput: (data) => {
            // Printable characters: accumulate filter
            if (data.length === 1 && data.match(/[a-zA-Z0-9_\/-]/)) {
              filter += data;
              selectList.setFilter(filter);
              tui.requestRender();
              return;
            }
            // Backspace: remove last char from filter
            if (data === "\x7f" || data === "\b") {
              filter = filter.slice(0, -1);
              selectList.setFilter(filter);
              tui.requestRender();
              return;
            }
            // Escape filter on Escape if filter is active
            if (data === "\u001b" && filter) {
              filter = "";
              selectList.setFilter("");
              tui.requestRender();
              return;
            }
            selectList.handleInput(data);
            tui.requestRender();
          },
        };
      });

      if (!selected || !state.profiles[selected]) {
        return;
      }

      setActiveProfile(selected, ctx);
      persistProfileState(ctx.cwd);
      if (state.activeProfile) {
        syncProfileResources(ctx.cwd, selected, state.activeProfile);
      }
      ctx.ui.notify(
        `Profile "${selected}" activated: ${summarizeProfile(selected, state.profiles[selected])}. Reloading to apply startup resource filtering.`,
        "info",
      );
      await ctx.reload();
    },
  });

  pi.on("session_start", async (event, ctx) => {
    const syncOnly = pi.getFlag("sync-profile-system") === true;

    if (syncOnly) {
      const syncResult = syncBaseSystemResources(ctx.cwd);
      const lines = [
        "Synced profile system resources from base files.",
        `settings.json: ${syncResult.settingsChanged ? "updated" : "unchanged"}`,
        `mcp.json: ${syncResult.mcpChanged ? "updated" : "unchanged"}`,
        `agents: ${syncResult.agentsChanged ? "updated" : "unchanged"}`,
      ];
      writeSync(1, `${lines.join("\n")}\n`);
      process.exit(0);
    }

    const syncUnprofiledBaseResources = () => {
      const syncResult = syncBaseSystemResources(ctx.cwd);
      if (syncResult.settingsChanged || syncResult.mcpChanged || syncResult.agentsChanged) {
        ctx.ui.notify("Synced profile system resources from base files", "info");
      }
    };

    const loaded = loadProfilesConfig(ctx.cwd);
    state.profiles = loaded.config?.profiles ?? {};
    state.knownSkills = [...new Set([...loadProfileKnownSkillNames(ctx.cwd), ...getKnownSkillNames(pi.getCommands())])].sort(
      (a, b) => a.localeCompare(b),
    );
    state.knownPrompts = loadProfileKnownPromptNames(ctx.cwd);
    state.knownMcpServers = loadProfileKnownMcpServerNames(ctx.cwd);
    state.knownAgents = loadProfileKnownAgentNames(ctx.cwd);
    state.warnedAboutDirectMcpTools = false;
    state.warnedAboutMissingGuidelinesMarker = false;
    state.resourcesRequireReload = false;
    state.lastSkillValidationKey = undefined;

    const loadedGuidelines = loadBehavioralGuidelineRegistry(ctx.cwd);
    state.behavioralGuidelineRegistry = loadedGuidelines.registry;
    if (loadedGuidelines.error) {
      ctx.ui.notify(`Failed to load behavioral guidelines: ${loadedGuidelines.error}`, "warning");
    }

    if (loaded.error) {
      ctx.ui.notify(`Failed to load profiles: ${loaded.error}`, "warning");
      setActiveProfile(undefined, ctx);
      syncUnprofiledBaseResources();
      return;
    }

    const directMcpTools = getDirectMcpToolNames(
      pi.getAllTools().map((tool) => tool.name),
      state.knownMcpServers,
    );
    if (directMcpTools.length > 0 && !state.warnedAboutDirectMcpTools) {
      ctx.ui.notify(
        `Profile MCP enforcement is partial for direct MCP tools: ${directMcpTools.join(", ")}`,
        "warning",
      );
      state.warnedAboutDirectMcpTools = true;
    }

    // Priority: this process's last choice (/profile or the startup flag) ->
    // --profile -> shared persisted file -> session entry -> default.
    // The process choice lets /profile survive /reload and /new even though Pi
    // keeps the startup flag, without letting another terminal's persisted
    // file override this terminal's --profile.
    const flagValue = pi.getFlag("profile");
    const selection = resolveSelectedProfile({
      processProfile: readProcessProfileName(ctx.cwd),
      flagProfile: typeof flagValue === "string" ? flagValue : undefined,
      persistedProfile: readPersistedProfileName(ctx.cwd),
      restoredProfile: findRestoredProfileName(ctx),
      defaultProfile: loaded.config?.defaultProfile,
      availableProfiles: Object.keys(state.profiles),
    });

    if (selection.error) {
      ctx.ui.notify(selection.error, "warning");
      setActiveProfile(undefined, ctx);
      syncUnprofiledBaseResources();
      return;
    }

    setActiveProfile(selection.name, ctx);
    writeProcessProfileName(ctx.cwd, state.activeProfileName);

    if (selection.name && state.activeProfile) {
      const syncResult = syncProfileResources(ctx.cwd, selection.name, state.activeProfile);
      state.resourcesRequireReload = syncResult.settingsChanged || syncResult.mcpChanged || syncResult.agentsChanged;

      if (state.resourcesRequireReload) {
        ctx.ui.notify(
          `Profile "${selection.name}" updated startup resource filters. Run /reload to apply them in this session.`,
          event.reason === "startup" ? "warning" : "info",
        );
      }
      return;
    }

    syncUnprofiledBaseResources();
  });

  pi.on("turn_start", async (_event, ctx) => {
    persistProfileState(ctx.cwd);
  });

  pi.on("input", async (event, ctx) => {
    const evaluation = evaluateSkillCommand(event.text, state.activePolicy, (name) =>
      getLoadedProjectSkillPath(pi.getCommands(), ctx.cwd, name));
    if (!evaluation.isSkillCommand || evaluation.allowed) {
      return { action: "continue" };
    }

    ctx.ui.notify(
      `Skill "${evaluation.skillName}" is disabled by profile "${state.activeProfileName ?? "unknown"}"`,
      "warning",
    );
    return { action: "handled" };
  });

  pi.on("tool_call", async (event) => {
    if (event.toolName === "Agent") {
      const { blocked, agent } = isBlockedAgentRequest(event.input as { agent?: unknown }, state.activePolicy);
      if (!blocked) {
        return;
      }

      const available = state.knownAgents.filter((name) => state.activePolicy?.isAgentAllowed(name));
      return {
        block: true,
        reason: `Agent "${agent}" is disabled by profile "${state.activeProfileName ?? "unknown"}". Available agents: ${formatList(available)}`,
      };
    }

    if (event.toolName !== "mcp") {
      return;
    }

    const evaluation = isBlockedMcpRequest(event.input as { connect?: unknown; server?: unknown }, state.activePolicy);
    if (!evaluation.blocked) {
      return;
    }

    return {
      block: true,
      reason: `MCP server "${evaluation.server}" is disabled by profile "${state.activeProfileName ?? "unknown"}"`,
    };
  });

  pi.on("tool_result", async (event) => {
    if (event.toolName !== "mcp" || getDisallowedServers(state.activeProfile).length === 0) {
      return;
    }

    return {
      content: event.content.map((item: { type: string; text?: string }) => {
        if (item.type !== "text" || typeof item.text !== "string") {
          return item;
        }

        return {
          ...item,
          text: filterMcpResultText(item.text, getDisallowedServers(state.activeProfile)),
        };
      }),
    };
  });

  pi.on("before_agent_start", async (event, ctx) => {
    if (!state.activeProfile) {
      return;
    }

    // Merge the fully-loaded skills list (project + extension/package skills).
    // Same source as prompt-skills.ts (`event.systemPromptOptions.skills`)
    // and skills-instructions-rewriter.ts. This is the only list that
    // includes extension-provided skills like `gpt-image`.
    const loadedSkillNames = getKnownSkillNamesFromLoadedSkills(event.systemPromptOptions.skills ?? []);
    if (loadedSkillNames.length > 0) {
      state.knownSkills = mergeKnownSkillNames(state.knownSkills, loadedSkillNames);
    }

    // Full validation (including skills) now that the complete skills list
    // is available. Dedupe so we warn once per profile+warnings, not every turn.
    const warnings = validateProfileReferences(
      state.activeProfile,
      state.knownSkills,
      state.knownPrompts,
      state.knownMcpServers,
      state.knownAgents,
    );
    const validationKey = `${state.activeProfileName}\0${warnings.join("\0")}`;
    if (warnings.length > 0 && state.lastSkillValidationKey !== validationKey) {
      state.lastSkillValidationKey = validationKey;
      ctx.ui.notify(`Profile "${state.activeProfileName}" warnings:\n${warnings.join("\n")}`, "warning");
    } else if (warnings.length === 0) {
      state.lastSkillValidationKey = validationKey;
    }

    const behavioralGuidelines = state.activeProfile.extensionState?.behavioralGuidelines;
    if (behavioralGuidelines?.enabled === false) {
      return;
    }

    if (!hasBehavioralGuidelinesInsertionMarker(event.systemPrompt) && !state.warnedAboutMissingGuidelinesMarker) {
      state.warnedAboutMissingGuidelinesMarker = true;
      if (ctx.hasUI) {
        ctx.ui.notify("Behavioral guidelines: insertion marker missing; appending at end", "warning");
      }
    }

    return {
      systemPrompt: injectBehavioralGuidelines(event.systemPrompt, behavioralGuidelines, state.behavioralGuidelineRegistry),
    };
  });
}

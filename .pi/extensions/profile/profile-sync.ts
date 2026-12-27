import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";

import { createProfilePolicy, createSkillPolicy, normalizeSkillSelector, PROFILE_WILDCARD, type ProfileDefinition } from "./profile-policy.ts";

// Built into pi-subagents-lite: they exist even without a Markdown file.
const BUILTIN_AGENT_NAMES = ["general-purpose", "Explore"];

interface JsonObject {
  [key: string]: unknown;
}

interface ManagedProfileState {
  managedSkillEntries?: string[];
  managedPromptEntries?: string[];
  managedPackageEntries?: string[];
  managedExtensionEntries?: string[];
  managedAgentFiles?: string[];
}

export interface SyncProfileResourcesResult {
  changed: boolean;
  settingsChanged: boolean;
  mcpChanged: boolean;
  agentsChanged: boolean;
}

interface ProjectSkillResource {
  name: string;
  overrideEntry: string;
}

function isObject(value: unknown): value is JsonObject {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function getPiDir(cwd: string): string {
  return join(cwd, ".pi");
}

function getLocalStateDir(cwd: string): string {
  return join(getPiDir(cwd), ".local");
}

function getProfileStatePath(cwd: string): string {
  return join(getLocalStateDir(cwd), "profile-state.json");
}

function getManagedStatePath(cwd: string): string {
  return join(getLocalStateDir(cwd), "profile-extension-state.json");
}

function getSettingsBasePath(cwd: string): string {
  return join(getPiDir(cwd), "settings.base.json");
}

function getSettingsPath(cwd: string): string {
  return join(getPiDir(cwd), "settings.json");
}

function getMcpBasePath(cwd: string): string {
  return join(getPiDir(cwd), "mcp.base.json");
}

function getMcpPath(cwd: string): string {
  return join(getPiDir(cwd), "mcp.json");
}

function readJsonObject(path: string): JsonObject | undefined {
  if (!existsSync(path)) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
    return isObject(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function mergeSettingsOverride(settings: JsonObject, override: Record<string, unknown> | undefined): JsonObject {
  if (!override) {
    return settings;
  }

  const merged: JsonObject = { ...settings };
  for (const [key, overrideValue] of Object.entries(override)) {
    const baseValue = merged[key];
    merged[key] = isObject(baseValue) && isObject(overrideValue)
      ? mergeSettingsOverride(baseValue, overrideValue)
      : overrideValue;
  }

  return merged;
}

function writeJsonObject(path: string, value: JsonObject): boolean {
  mkdirSync(dirname(path), { recursive: true });
  const nextContent = `${JSON.stringify(value, null, 2)}\n`;
  const currentContent = existsSync(path) ? readFileSync(path, "utf8") : undefined;

  if (currentContent === nextContent) {
    return false;
  }

  writeFileSync(path, nextContent);
  return true;
}

function readManagedState(cwd: string): ManagedProfileState {
  const parsed = readJsonObject(getManagedStatePath(cwd));
  if (!parsed) {
    return {};
  }

  return {
    managedSkillEntries: Array.isArray(parsed.managedSkillEntries)
      ? parsed.managedSkillEntries.filter((entry): entry is string => typeof entry === "string")
      : [],
    managedPromptEntries: Array.isArray(parsed.managedPromptEntries)
      ? parsed.managedPromptEntries.filter((entry): entry is string => typeof entry === "string")
      : [],
    managedPackageEntries: Array.isArray(parsed.managedPackageEntries)
      ? parsed.managedPackageEntries.filter((entry): entry is string => typeof entry === "string")
      : [],
    managedExtensionEntries: Array.isArray(parsed.managedExtensionEntries)
      ? parsed.managedExtensionEntries.filter((entry): entry is string => typeof entry === "string")
      : [],
    managedAgentFiles: Array.isArray(parsed.managedAgentFiles)
      ? parsed.managedAgentFiles.filter((entry): entry is string => typeof entry === "string")
      : [],
  };
}

function extractFrontmatterName(content: string): string | undefined {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/m)?.[1]?.match(/(?:^|\r?\n)name:\s*([^\r\n]+)/);
  return match?.[1]?.trim().replace(/^['"]|['"]$/g, "") || undefined;
}

function extractSkillName(skillFilePath: string): string {
  try {
    const name = extractFrontmatterName(readFileSync(skillFilePath, "utf8"));
    if (name) {
      return name;
    }
  } catch {
    // Ignore parse failures and fall back to directory name.
  }

  return basename(dirname(skillFilePath)) || "unknown-skill";
}

function collectProjectSkillResources(dir: string, piDir: string, results: ProjectSkillResource[]): void {
  if (!existsSync(dir)) {
    return;
  }

  const entries = readdirSync(dir, { withFileTypes: true });
  const skillFile = entries.find((entry) => entry.name === "SKILL.md");
  if (skillFile) {
    const skillPath = join(dir, skillFile.name);
    results.push({
      name: extractSkillName(skillPath),
      overrideEntry: relative(piDir, dir).replace(/\\/g, "/"),
    });
    return;
  }

  for (const entry of entries) {
    if (entry.name.startsWith(".")) {
      continue;
    }

    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectProjectSkillResources(fullPath, piDir, results);
      continue;
    }

    if (dir.endsWith("/skills") || dir.endsWith("\\skills")) {
      if (entry.isFile() && entry.name.endsWith(".md")) {
        results.push({
          name: entry.name.replace(/\.md$/i, ""),
          overrideEntry: relative(piDir, fullPath).replace(/\\/g, "/"),
        });
      }
    }
  }
}

function loadProjectSkillResources(cwd: string): ProjectSkillResource[] {
  const piDir = getPiDir(cwd);
  const skillsDir = join(piDir, "skills");
  const resources: ProjectSkillResource[] = [];
  collectProjectSkillResources(skillsDir, piDir, resources);

  return resources.sort((a, b) => a.overrideEntry.localeCompare(b.overrideEntry, "en"));
}

function dedupeSorted(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

function resourceName(entry: string): string {
  return entry.startsWith("-") ? entry.slice(1) : entry;
}

function getSettingEntries(settings: JsonObject | undefined, key: "packages" | "extensions"): string[] {
  return Array.isArray(settings?.[key]) ? settings[key].filter((entry): entry is string => typeof entry === "string") : [];
}

function loadProjectPromptResources(cwd: string): ProjectSkillResource[] {
  const piDir = getPiDir(cwd);
  const promptsDir = join(piDir, "prompts");
  if (!existsSync(promptsDir)) {
    return [];
  }

  return readdirSync(promptsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md") && !entry.name.startsWith(".") && !entry.name.startsWith("_"))
    .map((entry) => {
      const fullPath = join(promptsDir, entry.name);
      return {
        name: entry.name.replace(/\.md$/i, ""),
        overrideEntry: relative(piDir, fullPath).replace(/\\/g, "/"),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function getAgentsBaseDir(cwd: string): string {
  return join(getPiDir(cwd), "agents-base");
}

function getAgentsDir(cwd: string): string {
  return join(getPiDir(cwd), "agents");
}

/** Agent definitions in a directory; Markdown without a frontmatter name (e.g. README.md) is not an agent. */
function loadAgentFiles(dir: string): Array<{ file: string; name: string; content: string }> {
  if (!existsSync(dir)) {
    return [];
  }

  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .flatMap((entry) => {
      const content = readFileSync(join(dir, entry.name), "utf8");
      // Frontmatter must open the file; README.md contains an example block further down.
      const name = content.startsWith("---") ? extractFrontmatterName(content) : undefined;
      return name ? [{ file: entry.name, name, content }] : [];
    });
}

/**
 * Generates .pi/agents from .pi/agents-base. A disabled agent becomes a hidden
 * stub rather than a missing file, because a missing file would expose the
 * built-in or user-level agent of the same name.
 *
 * Files in .pi/agents that this function did not generate are kept. Without
 * .pi/agents-base, .pi/agents is left untouched.
 */
function syncAgentFiles(cwd: string, profile: ProfileDefinition, previousFiles: string[]): { changed: boolean; files: string[] } {
  if (!existsSync(getAgentsBaseDir(cwd))) {
    return { changed: false, files: previousFiles };
  }

  const agentsDir = getAgentsDir(cwd);
  const policy = createProfilePolicy(profile);
  const hiddenStub = (name: string) => `---\nname: ${JSON.stringify(name)}\nhidden: true\n---\n`;
  const sources = loadAgentFiles(getAgentsBaseDir(cwd));
  const nextFiles = new Map<string, string>();

  for (const { file, name, content } of sources) {
    nextFiles.set(file, policy.isAgentAllowed(name) ? content : hiddenStub(name));
  }
  for (const name of BUILTIN_AGENT_NAMES) {
    const file = `${name}.md`;
    const isUserFile = existsSync(join(agentsDir, file)) && !previousFiles.includes(file);
    if (!policy.isAgentAllowed(name) && !sources.some((source) => source.name === name) && !nextFiles.has(file) && !isUserFile) {
      nextFiles.set(file, hiddenStub(name));
    }
  }

  let changed = false;
  mkdirSync(agentsDir, { recursive: true });
  for (const file of previousFiles) {
    const path = join(agentsDir, basename(file));
    if (!nextFiles.has(file) && existsSync(path)) {
      rmSync(path);
      changed = true;
    }
  }
  for (const [file, content] of nextFiles) {
    const path = join(agentsDir, file);
    if (!existsSync(path) || readFileSync(path, "utf8") !== content) {
      writeFileSync(path, content);
      changed = true;
    }
  }

  return { changed, files: [...nextFiles.keys()].sort() };
}

function buildManagedSettingEntries(defaultEntries: string[], enabled: string[] = [], disabled: string[] = []): string[] {
  const enabledNames = new Set(enabled.map(resourceName));
  const disabledNames = new Set(disabled.map(resourceName));
  const seenNames = new Set<string>();
  const entries: string[] = [];

  function add(entry: string): void {
    const name = resourceName(entry);
    if (seenNames.has(name)) {
      return;
    }

    seenNames.add(name);
    entries.push(entry);
  }

  for (const entry of defaultEntries) {
    const name = resourceName(entry);
    if (disabledNames.has(name)) {
      add(`-${name}`);
    } else if (enabledNames.has(name)) {
      add(name);
    } else {
      add(entry);
    }
  }

  for (const entry of enabled) {
    const name = resourceName(entry);
    if (!disabledNames.has(name)) {
      add(name);
    }
  }

  for (const entry of disabled) {
    add(`-${resourceName(entry)}`);
  }

  return entries;
}

function resourceMatches(set: Set<string>, name: string, overrideEntry: string): boolean {
  return set.has(name) || set.has(overrideEntry);
}

function normalizeResourceSet(values: string[] = []): Set<string> {
  return new Set(values.map(resourceName));
}

function buildManagedSkillEntries(
  cwd: string,
  profile: ProfileDefinition,
  settings: JsonObject,
  previousManaged: string[],
): string[] {
  const skills = loadProjectSkillResources(cwd);
  const policy = createSkillPolicy(profile);
  const alwaysAllowed = new Set(skills
    .filter((skill) => policy.isAlwaysEnabled(skill.name, skill.overrideEntry))
    .map((skill) => skill.overrideEntry));
  const previous = new Set(previousManaged);
  const exclusions = new Set<string>();
  if (Array.isArray(settings.skills)) {
    settings.skills = settings.skills.filter((entry) => {
      if (typeof entry !== "string" || !entry.startsWith("-") || previous.has(entry)) return true;
      const path = normalizeSkillSelector(entry);
      if (alwaysAllowed.has(path)) return false;
      exclusions.add(path);
      return true;
    });
  }

  // Pi deduplicates by skill name at discovery time. Exclude losing paths before
  // it loads skills, rather than trying to replace the winner or hide the warning later.
  const winners = new Map<string, { skill: ProjectSkillResource; priority: number }>();
  for (const skill of skills) {
    if (exclusions.has(skill.overrideEntry)) continue;
    const priority = policy.priority(skill.name, skill.overrideEntry);
    if (priority > 0 && priority > (winners.get(skill.name)?.priority ?? 0)) {
      winners.set(skill.name, { skill, priority });
    }
  }
  return dedupeSorted(skills
    .filter((skill) => !exclusions.has(skill.overrideEntry) && winners.get(skill.name)?.skill !== skill)
    .map((skill) => `-${skill.overrideEntry}`));
}

function buildManagedPromptEntries(cwd: string, profile: ProfileDefinition): string[] {
  const enabledSet = normalizeResourceSet(profile.promptsEnable);
  const disabledSet = normalizeResourceSet(profile.promptsDisable);
  const enableAll = enabledSet.has(PROFILE_WILDCARD);
  const disableAll = disabledSet.has(PROFILE_WILDCARD);

  return dedupeSorted(
    loadProjectPromptResources(cwd)
      .filter(
        (prompt) =>
          disableAll ||
          resourceMatches(disabledSet, prompt.name, prompt.overrideEntry) ||
          (!enableAll && enabledSet.size > 0 && !resourceMatches(enabledSet, prompt.name, prompt.overrideEntry)),
      )
      .map((prompt) => `-${prompt.overrideEntry}`),
  );
}

function mergeManagedSettingEntries(
  settings: JsonObject,
  key: "skills" | "prompts" | "packages" | "extensions",
  previousManaged: string[],
  nextManaged: string[],
): JsonObject {
  const managedResourceNames = new Set([...previousManaged, ...nextManaged].map(resourceName));
  const preservedEntries = Array.isArray(settings[key])
    ? settings[key].filter(
        (entry): entry is string => typeof entry === "string" && !managedResourceNames.has(resourceName(entry)),
      )
    : [];

  const nextSettings: JsonObject = { ...settings };
  const mergedEntries = [...preservedEntries, ...nextManaged];

  if (mergedEntries.length > 0) {
    nextSettings[key] = mergedEntries;
  } else {
    delete nextSettings[key];
  }

  return nextSettings;
}

function filterMcpConfig(baseline: JsonObject, profile: ProfileDefinition): JsonObject {
  const existingServers = isObject(baseline.mcpServers) ? baseline.mcpServers : {};
  const enabledSet = new Set(profile.mcpServersEnable ?? []);
  const disabledSet = new Set(profile.mcpServersDisable ?? []);
  const enableAll = enabledSet.has(PROFILE_WILDCARD);
  const disableAll = disabledSet.has(PROFILE_WILDCARD);
  const filteredServers = Object.fromEntries(
    Object.entries(existingServers).filter(([name]) => {
      if (disableAll || disabledSet.has(name)) {
        return false;
      }

      if (enabledSet.size === 0 || enableAll) {
        return true;
      }

      return enabledSet.has(name);
    }),
  );

  return {
    ...baseline,
    mcpServers: filteredServers,
  };
}

export function readPersistedProfileName(cwd: string): string | undefined {
  const parsed = readJsonObject(getProfileStatePath(cwd));
  return typeof parsed?.name === "string" ? parsed.name : undefined;
}

export function writePersistedProfileName(cwd: string, name: string | undefined): boolean {
  if (!name) {
    return false;
  }

  mkdirSync(getLocalStateDir(cwd), { recursive: true });
  return writeJsonObject(getProfileStatePath(cwd), { name });
}

export function loadProfileKnownSkillNames(cwd: string): string[] {
  return dedupeSorted(loadProjectSkillResources(cwd).map((skill) => skill.name));
}

export function loadProfileKnownPromptNames(cwd: string): string[] {
  return dedupeSorted(loadProjectPromptResources(cwd).map((prompt) => prompt.name));
}

export function loadProfileKnownAgentNames(cwd: string): string[] {
  const agents = [...loadAgentFiles(getAgentsBaseDir(cwd)), ...loadAgentFiles(getAgentsDir(cwd))];
  return dedupeSorted([...BUILTIN_AGENT_NAMES, ...agents.map((agent) => agent.name)]);
}

export function loadProfileKnownMcpServerNames(cwd: string): string[] {
  const source = readJsonObject(getMcpBasePath(cwd)) ?? readJsonObject(getMcpPath(cwd));
  const servers = isObject(source?.mcpServers) ? source.mcpServers : {};
  return Object.keys(servers).sort((a, b) => a.localeCompare(b));
}

/**
 * Syncs .pi/settings.base.json into .pi/settings.json.
 *
 * For each top-level key present in the base file, the base value replaces
 * the corresponding settings.json value (base is the source of truth).
 * Keys that exist only in settings.json (e.g. `skills` managed by profiles)
 * are preserved.
 *
 * Returns true if settings.json was modified.
 */
export function syncBaseSettings(cwd: string): boolean {
  const baseSettings = readJsonObject(getSettingsBasePath(cwd));
  if (!baseSettings) {
    return false;
  }

  const currentSettings = readJsonObject(getSettingsPath(cwd)) ?? {};

  // Start from current settings to preserve settings.json-only keys
  // (e.g. `skills` managed by profile extension),
  // then overwrite with every key from base (base is source of truth).
  const merged: JsonObject = { ...currentSettings };
  for (const key of Object.keys(baseSettings)) {
    merged[key] = baseSettings[key];
  }

  return writeJsonObject(getSettingsPath(cwd), merged);
}

export function syncBaseSystemResources(cwd: string): { settingsChanged: boolean; mcpChanged: boolean; agentsChanged: boolean } {
  mkdirSync(getLocalStateDir(cwd), { recursive: true });

  const settingsChanged = syncBaseSettings(cwd);

  const baseMcp = readJsonObject(getMcpBasePath(cwd));
  let mcpChanged = false;

  if (baseMcp) {
    const currentMcp = readJsonObject(getMcpPath(cwd)) ?? {};
    const mergedMcp: JsonObject = { ...currentMcp };
    for (const key of Object.keys(baseMcp)) {
      mergedMcp[key] = baseMcp[key];
    }
    mcpChanged = writeJsonObject(getMcpPath(cwd), mergedMcp);
  }

  const managedState = readManagedState(cwd);
  const agents = syncAgentFiles(cwd, {}, managedState.managedAgentFiles ?? []);
  writeJsonObject(getManagedStatePath(cwd), { ...managedState, managedAgentFiles: agents.files });

  return { settingsChanged, mcpChanged, agentsChanged: agents.changed };
}

export function syncProfileResources(cwd: string, profileName: string, profile: ProfileDefinition): SyncProfileResourcesResult {
  mkdirSync(getPiDir(cwd), { recursive: true });

  const managedState = readManagedState(cwd);
  const settingsPath = getSettingsPath(cwd);
  const baseSettings = readJsonObject(getSettingsBasePath(cwd));
  const currentSettings = baseSettings ?? readJsonObject(settingsPath) ?? {};
  const previousManagedSkillEntries = baseSettings ? [] : (managedState.managedSkillEntries ?? []);
  const nextManagedSkillEntries = buildManagedSkillEntries(cwd, profile, currentSettings, previousManagedSkillEntries);
  const nextManagedPromptEntries = buildManagedPromptEntries(cwd, profile);
  const nextManagedPackageEntries = buildManagedSettingEntries(
    getSettingEntries(baseSettings, "packages"),
    profile.packagesEnable,
    profile.packagesDisable,
  );
  const nextManagedExtensionEntries = buildManagedSettingEntries(
    getSettingEntries(baseSettings, "extensions"),
    profile.extensionsEnable,
    profile.extensionsDisable,
  );
  const previousManagedPromptEntries = baseSettings ? [] : (managedState.managedPromptEntries ?? []);
  const previousManagedPackageEntries = baseSettings ? [] : (managedState.managedPackageEntries ?? []);
  const previousManagedExtensionEntries = baseSettings ? [] : (managedState.managedExtensionEntries ?? []);
  const nextSettings = mergeManagedSettingEntries(
    mergeManagedSettingEntries(
      mergeManagedSettingEntries(
        mergeManagedSettingEntries(
          currentSettings,
          "skills",
          previousManagedSkillEntries,
          nextManagedSkillEntries,
        ),
        "prompts",
        previousManagedPromptEntries,
        nextManagedPromptEntries,
      ),
      "packages",
      previousManagedPackageEntries,
      nextManagedPackageEntries,
    ),
    "extensions",
    previousManagedExtensionEntries,
    nextManagedExtensionEntries,
  );
  const settingsChanged = writeJsonObject(
    settingsPath,
    mergeSettingsOverride(nextSettings, profile.extra?.override),
  );

  const mcpBaseline = readJsonObject(getMcpBasePath(cwd)) ?? readJsonObject(getMcpPath(cwd));
  let mcpChanged = false;

  if (mcpBaseline) {
    mcpChanged = writeJsonObject(getMcpPath(cwd), filterMcpConfig(mcpBaseline, profile));
  }

  const agents = syncAgentFiles(cwd, profile, managedState.managedAgentFiles ?? []);

  const persistedChanged = writePersistedProfileName(cwd, profileName);
  const managedStateChanged = writeJsonObject(getManagedStatePath(cwd), {
    managedSkillEntries: nextManagedSkillEntries,
    managedPromptEntries: nextManagedPromptEntries,
    managedPackageEntries: nextManagedPackageEntries,
    managedExtensionEntries: nextManagedExtensionEntries,
    managedAgentFiles: agents.files,
  });

  return {
    changed: persistedChanged || settingsChanged || mcpChanged || agents.changed || managedStateChanged,
    settingsChanged,
    mcpChanged,
    agentsChanged: agents.changed,
  };
}

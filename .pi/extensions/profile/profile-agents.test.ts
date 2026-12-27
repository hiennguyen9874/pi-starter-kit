import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import profileExtension, { isBlockedAgentRequest, validateProfileReferences } from "./index.ts";
import { loadProfilesConfig } from "./profile-config.ts";
import { createProfilePolicy } from "./profile-policy.ts";
import { loadProfileKnownAgentNames, syncBaseSystemResources, syncProfileResources } from "./profile-sync.ts";

const agentContent = (name: string) => `---\nname: ${name}\ndescription: ${name}\n---\n\n# ${name}\n`;

function createRoot(t: TestContext, agents: string[]): string {
  const root = mkdtempSync(join(tmpdir(), "pi-profile-agents-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, ".pi", "agents-base"), { recursive: true });
  writeFileSync(join(root, ".pi", "agents-base", "README.md"), "# Docs\n\n```markdown\n---\nname: example\n---\n```\n");
  for (const name of agents) {
    writeFileSync(join(root, ".pi", "agents-base", `${name}.md`), agentContent(name));
  }
  return root;
}

const readAgent = (root: string, name: string) => readFileSync(join(root, ".pi", "agents", `${name}.md`), "utf8");
const isStub = (root: string, name: string) => /^hidden: true$/m.test(readAgent(root, name));

test("without agent fields every agent is copied and README is skipped", (t) => {
  const root = createRoot(t, ["Explore", "Spec-Review"]);

  assert.equal(syncProfileResources(root, "p", {}).agentsChanged, true);
  assert.deepEqual(readdirSync(join(root, ".pi", "agents")).sort(), ["Explore.md", "Spec-Review.md"]);
  assert.equal(readAgent(root, "Explore"), agentContent("Explore"));
  assert.equal(syncProfileResources(root, "p", {}).changed, false);
});

test("allow-list hides other agents, including built-ins without a file, and is reversible", (t) => {
  const root = createRoot(t, ["Explore", "Spec-Review"]);

  syncProfileResources(root, "review", { agentsEnable: ["spec-review"] });
  assert.equal(readAgent(root, "Spec-Review"), agentContent("Spec-Review"));
  assert.equal(isStub(root, "Explore"), true);
  assert.equal(isStub(root, "general-purpose"), true);

  assert.equal(syncBaseSystemResources(root).agentsChanged, true);
  assert.equal(readAgent(root, "Explore"), agentContent("Explore"));
  assert.equal(existsSync(join(root, ".pi", "agents", "general-purpose.md")), false);
});

test("sync removes agents deleted from agents-base but keeps user files", (t) => {
  const root = createRoot(t, ["Old", "Spec-Review"]);
  syncProfileResources(root, "p", {});
  writeFileSync(join(root, ".pi", "agents", "general-purpose.md"), agentContent("general-purpose"));
  rmSync(join(root, ".pi", "agents-base", "Old.md"));

  syncProfileResources(root, "p", { agentsDisable: ["*"] });
  assert.equal(existsSync(join(root, ".pi", "agents", "Old.md")), false);
  assert.equal(readAgent(root, "general-purpose"), agentContent("general-purpose"));
  assert.equal(isStub(root, "Spec-Review"), true);
});

test("without agents-base, .pi/agents is untouched", (t) => {
  const root = createRoot(t, []);
  rmSync(join(root, ".pi", "agents-base"), { recursive: true });
  mkdirSync(join(root, ".pi", "agents"));
  writeFileSync(join(root, ".pi", "agents", "Mine.md"), agentContent("Mine"));

  assert.equal(syncProfileResources(root, "p", { agentsDisable: ["*"] }).agentsChanged, false);
  assert.deepEqual(readdirSync(join(root, ".pi", "agents")), ["Mine.md"]);
  assert.equal(readAgent(root, "Mine"), agentContent("Mine"));
});

test("agent requests follow the policy and default to general-purpose", () => {
  const policy = createProfilePolicy({ agentsEnable: ["Spec-Review", "Explore"], agentsDisable: ["Explore"] });

  assert.equal(isBlockedAgentRequest({ agent: "spec-review" }, policy).blocked, false);
  assert.equal(isBlockedAgentRequest({ agent: "explore" }, policy).blocked, true);
  assert.deepEqual(isBlockedAgentRequest({ agent: null }, policy), { blocked: true, agent: "general-purpose" });
  assert.equal(isBlockedAgentRequest({}, createProfilePolicy({})).blocked, false);
  assert.equal(isBlockedAgentRequest({}, undefined).blocked, false);
});

test("unknown agent names are reported", (t) => {
  const known = loadProfileKnownAgentNames(createRoot(t, ["Spec-Review"]));

  assert.deepEqual(known, ["Explore", "general-purpose", "Spec-Review"]);
  assert.deepEqual(validateProfileReferences({ agentsEnable: ["*", "spec-review"], agentsDisable: ["Typo"] }, [], [], [], known), [
    "Unknown agent: Typo",
  ]);
});

test("the tool_call hook blocks disabled agents and lists the available ones", async (t) => {
  const root = createRoot(t, ["Spec-Review"]);
  mkdirSync(join(root, ".pi", "profiles"));
  writeFileSync(join(root, ".pi", "profiles.json"), JSON.stringify({ defaultProfile: "review" }));
  writeFileSync(join(root, ".pi", "profiles", "review.yaml"), "agentsEnable: [Spec-Review]\n");
  const handlers: Record<string, Function> = {};
  profileExtension({
    registerFlag() {},
    registerCommand() {},
    getFlag: () => undefined,
    getCommands: () => [],
    getAllTools: () => [],
    appendEntry() {},
    on: (event: string, handler: Function) => { handlers[event] = handler; },
  } as any);
  const ctx = {
    cwd: root,
    ui: { theme: { fg: (_color: string, text: string) => text }, setStatus() {}, notify() {} },
    sessionManager: { getEntries: () => [], getBranch: () => [] },
  };

  await handlers.session_start({ reason: "startup" }, ctx);
  const blocked = await handlers.tool_call({ toolName: "Agent", input: { prompt: "x" } }, ctx);
  assert.equal(blocked.block, true);
  assert.match(blocked.reason, /"general-purpose" is disabled by profile "review"\. Available agents: Spec-Review$/);
  assert.equal(await handlers.tool_call({ toolName: "Agent", input: { agent: "Spec-Review" } }, ctx), undefined);
});

test("every agent named by a repository profile exists", () => {
  const { config, error } = loadProfilesConfig(process.cwd());
  assert.equal(error, undefined);
  const known = loadProfileKnownAgentNames(process.cwd());
  for (const [name, profile] of Object.entries(config!.profiles)) {
    const { agentsEnable, agentsDisable } = profile;
    assert.deepEqual(validateProfileReferences({ agentsEnable, agentsDisable }, [], [], [], known), [], name);
  }
});

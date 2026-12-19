import assert from "node:assert/strict";
import test from "node:test";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import disableModelSection from "../disable-model-section.ts";

const identity = { id: "example", name: "Example", provider: "test" };
const modelSection = "<model>\nYou are powered by the model Example (id: example, provider: test).\n</model>";
const prompt = `Preamble\n\n${modelSection}\n\n<cwd>\n/project\n</cwd>`;

function setup() {
  const handlers = new Map<string, (event: any) => any>();
  disableModelSection({
    on(name: string, handler: (event: any) => any) {
      handlers.set(name, handler);
    },
  } as unknown as ExtensionAPI);
  return (name: string, event: unknown) => handlers.get(name)!(event);
}

test("does not force a prompt when Pi is using structured sections", () => {
  const emit = setup();
  const options = { model: identity, forceSystemPrompt: undefined };
  assert.equal(emit("before_agent_start", { systemPromptOptions: options }), undefined);
  assert.equal(options.model, undefined);
  assert.equal(options.forceSystemPrompt, undefined);
  assert.equal(emit("context_with_system", { messages: [
    { role: "system", content: "", sections: { cwd: "/project" } },
  ] }), undefined);
});

test("strips Pi's section from forced text without removing other XML", () => {
  const emit = setup();
  const custom = "<model>\nProject domain model\n</model>";
  const options = { model: identity, forceSystemPrompt: `${prompt}\n\n${custom}` };
  emit("before_agent_start", { systemPromptOptions: options });
  assert.equal(options.model, undefined);
  assert.equal(options.forceSystemPrompt, `Preamble\n\n<cwd>\n/project\n</cwd>\n\n${custom}`);
});

test("strips model patches without mutating the transcript or tool declarations", () => {
  const emit = setup();
  const head = {
    role: "system", content: "Preamble", sections: { model: modelSection, cwd: "/project" },
    toolsAdded: [{ name: "read" }],
  };
  const user = { role: "user", content: modelSection };
  const patch = {
    role: "system", content: "", sections: { model: null, rules: "Keep rules" },
    toolsRemoved: [{ name: "read" }],
  };
  const { messages } = emit("context_with_system", { messages: [head, user, patch] });
  assert.deepEqual(messages, [
    { ...head, sections: { cwd: "/project" } },
    user,
    { ...patch, sections: { rules: "Keep rules" } },
  ]);
  assert.equal(messages[1], user);
  assert.equal(messages[0].toolsAdded, head.toolsAdded);
  assert.equal(head.sections.model, modelSection);
  assert.equal(patch.sections.model, null);
});

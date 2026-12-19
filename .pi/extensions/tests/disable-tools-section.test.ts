import assert from "node:assert/strict";
import test from "node:test";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import disableToolsSection from "../disable-tools-section.ts";

const section = "<tools>\n- read: Read files\n\nAdditional tools may be available.\n</tools>";
const prompt = `Preamble\n\n${section}\n\n<cwd>\n/project\n</cwd>`;

function setup() {
  const handlers = new Map<string, (event: any) => any>();
  disableToolsSection({
    on(name: string, handler: (event: any) => any) {
      handlers.set(name, handler);
    },
  } as unknown as ExtensionAPI);
  return (name: string, event: unknown) => handlers.get(name)!(event);
}

test("does nothing when there is no forced prompt or tools section", () => {
  const emit = setup();
  const options = { forceSystemPrompt: undefined };
  assert.equal(emit("before_agent_start", { systemPromptOptions: options }), undefined);
  assert.equal(emit("agent_start", {}), undefined);
  assert.equal(options.forceSystemPrompt, undefined);
  assert.equal(emit("context_with_system", { messages: [
    { role: "system", content: "", sections: { cwd: "/project" } },
  ] }), undefined);
});

test("keeps the section for later before_agent_start handlers, strips it at agent_start", () => {
  const emit = setup();
  const options: { forceSystemPrompt?: string } = { forceSystemPrompt: undefined };
  emit("before_agent_start", { systemPromptOptions: options });
  // A later handler (pi-ipython) forces a prompt and places <ipython> after the section.
  options.forceSystemPrompt = `Preamble\n\n${section}\n\n<ipython>\nKernel\n</ipython>\n\n<cwd>\n/project\n</cwd>`;
  emit("agent_start", {});
  assert.equal(options.forceSystemPrompt, "Preamble\n\n<ipython>\nKernel\n</ipython>\n\n<cwd>\n/project\n</cwd>");
});

test("strips the section from forced text, including a trailing one", () => {
  const emit = setup();
  const options = { forceSystemPrompt: prompt };
  emit("before_agent_start", { systemPromptOptions: options });
  assert.equal(options.forceSystemPrompt, prompt);
  emit("context", { messages: [] });
  assert.equal(options.forceSystemPrompt, "Preamble\n\n<cwd>\n/project\n</cwd>");
  const trailing = { forceSystemPrompt: `Preamble\n\n${section}` };
  emit("before_agent_start", { systemPromptOptions: trailing });
  emit("agent_start", {});
  assert.equal(trailing.forceSystemPrompt, "Preamble\n\n");
});

test("strips tools patches without mutating the transcript or tool declarations", () => {
  const emit = setup();
  const head = {
    role: "system", content: "Preamble", sections: { tools: section, cwd: "/project" },
    toolsAdded: [{ name: "read" }],
  };
  const user = { role: "user", content: section };
  const patch = {
    role: "system", content: "", sections: { tools: null, rules: "Keep" },
    toolsRemoved: [{ name: "read" }],
  };
  const { messages } = emit("context_with_system", { messages: [head, user, patch] });
  assert.deepEqual(messages, [
    { ...head, sections: { cwd: "/project" } },
    user,
    { ...patch, sections: { rules: "Keep" } },
  ]);
  assert.equal(messages[1], user);
  assert.equal(messages[0].toolsAdded, head.toolsAdded);
  assert.equal(head.sections.tools, section);
  assert.equal(patch.sections.tools, null);
});

import assert from "node:assert/strict";
import test from "node:test";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import rewriteSystemIntro from "../rewrite-system-intro.ts";

const original = "You are a coding assistant running inside pi, a coding agent harness. Help users inspect files, run commands, and modify code.";
const expected = "You are a coding assistant. Help users inspect files, run commands, and modify code.";

function setup() {
  const handlers = new Map<string, (event: any) => any>();
  rewriteSystemIntro({ on: (n: string, h: (e: any) => any) => void handlers.set(n, h) } as unknown as ExtensionAPI);
  return (name: string, event: unknown) => handlers.get(name)!(event);
}

test("rewrites forced prompt", () => {
  const emit = setup();
  assert.deepEqual(emit("before_agent_start", { systemPrompt: `${original}\n\n<cwd>\n/p\n</cwd>` }), {
    systemPrompt: `${expected}\n\n<cwd>\n/p\n</cwd>`,
  });
  assert.equal(emit("before_agent_start", { systemPrompt: "other" }), undefined);
});

test("rewrites preamble section only", () => {
  const emit = setup();
  const user = { role: "user", content: original };
  const head = { role: "system", content: "", sections: { preamble: original, cwd: "/p" } };
  const { messages } = emit("context_with_system", { messages: [head, user] });
  assert.equal(messages[0].sections.preamble, expected);
  assert.equal(messages[0].sections.cwd, "/p");
  assert.equal(messages[1], user);
  assert.equal(head.sections.preamble, original);
  assert.equal(emit("context_with_system", { messages: [user] }), undefined);
});

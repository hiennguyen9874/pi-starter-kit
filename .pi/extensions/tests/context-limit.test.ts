import assert from "node:assert/strict";
import test from "node:test";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import contextLimit from "../context-limit.ts";

function setup() {
  let settings: object = {};
  let handler: (event: unknown, ctx: unknown) => void = () => {};
  contextLimit({
    on: (_name: string, fn: typeof handler) => (handler = fn),
    getSettings: () => settings,
  } as unknown as ExtensionAPI);
  const model = { provider: "anthropic", id: "m", contextWindow: 1_000_000 };
  const apply = (limit?: unknown) => {
    settings = { extensionState: { contextLimits: { "anthropic/m": limit } } };
    handler({}, { model });
    return model.contextWindow;
  };
  return { apply };
}

test("caps, raises and removes the limit from settings", () => {
  const { apply } = setup();
  assert.equal(apply(500_000), 500_000);
  assert.equal(apply(800_000), 800_000);
  assert.equal(apply(2_000_000), 1_000_000);
  assert.equal(apply(200_000), 200_000);
  assert.equal(apply(undefined), 1_000_000);
});

test("ignores invalid limits", () => {
  const { apply } = setup();
  for (const limit of [0, -1, 1.5, "500000", null]) assert.equal(apply(limit), 1_000_000);
});

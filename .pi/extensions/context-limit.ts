import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

// Caps the context window (not max output tokens) for these models in this project.
const LIMIT = 500_000;
const IDS = new Set(["claude-opus-5-6", "claude-sonnet-5-6", "claude-haiku-5-5"]);

export default function (pi: ExtensionAPI) {
  // Mutates the loaded model object: project .pi/ has no models.json override.
  const cap = (_event: unknown, ctx: ExtensionContext) => {
    const model = ctx.model;
    if (model?.provider === "anthropic" && IDS.has(model.id)) {
      model.contextWindow = Math.min(model.contextWindow, LIMIT);
    }
  };

  pi.on("session_start", cap);
  pi.on("model_select", cap);
  pi.on("before_agent_start", cap);
}

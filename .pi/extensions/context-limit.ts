import type { ExtensionAPI, ExtensionContext, Settings } from "@earendil-works/pi-coding-agent";

// Caps the context window (not max output tokens) of the models listed in Pi settings:
//   "extensionState": { "contextLimits": { "anthropic/claude-opus-5-6": 500000 } }
// Models without an entry keep their own context window.

// Kept on the model object so that changing or removing a limit survives /reload.
const ORIGINAL = Symbol.for("context-limit.originalContextWindow");

type Model = NonNullable<ExtensionContext["model"]> & { [ORIGINAL]?: number };
type ContextLimitSettings = Settings & { extensionState?: { contextLimits?: Record<string, unknown> } };

export default function (pi: ExtensionAPI) {
  // Mutates the loaded model object: project .pi/ has no models.json override.
  const cap = (_event: unknown, ctx: ExtensionContext) => {
    const model = ctx.model as Model | undefined;
    if (!model) return;

    const settings = pi.getSettings() as ContextLimitSettings;
    const limit = settings.extensionState?.contextLimits?.[`${model.provider}/${model.id}`];
    const original = model[ORIGINAL] ?? model.contextWindow;

    if (typeof limit === "number" && Number.isInteger(limit) && limit > 0) {
      model[ORIGINAL] = original;
      model.contextWindow = Math.min(original, limit);
    } else {
      model.contextWindow = original;
    }
  };

  pi.on("session_start", cap);
  pi.on("model_select", cap);
  pi.on("before_agent_start", cap);
}

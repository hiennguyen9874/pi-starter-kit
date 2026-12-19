import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const RENDERED_MODEL_SECTION = /^<model>\nYou are powered by the model [^\n]+\n<\/model>(?:\n\n|$)/gm;

export default function disableModelSection(pi: ExtensionAPI) {
  pi.on("before_agent_start", (event) => {
    // Hide the section from later prompt builders, and clean any prompt already forced
    // by an earlier handler. Pi projects forced text after context_with_system.
    const options = event.systemPromptOptions;
    options.model = undefined;
    if (options.forceSystemPrompt !== undefined) {
      options.forceSystemPrompt = options.forceSystemPrompt.replace(RENDERED_MODEL_SECTION, "");
    }
  });

  pi.on("context_with_system", (event) => {
    // Pi restores the current model after before_agent_start. Strip it from both
    // the leading message and later patches without changing the tool declarations.
    let changed = false;
    const messages = event.messages.map((message) => {
      if (message.role !== "system" || !message.sections || !Object.hasOwn(message.sections, "model")) {
        return message;
      }
      const sections = { ...message.sections };
      delete sections.model;
      changed = true;
      return { ...message, sections };
    });
    if (changed) return { messages };
  });
}

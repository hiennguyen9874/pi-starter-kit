import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const ORIGINAL = "You are a coding assistant running inside pi, a coding agent harness.";
const REPLACEMENT = "You are a coding assistant.";

/** Drop the Pi/harness identification from the default first sentence. */
export function rewriteIntro(text: string): string {
  return text.replace(ORIGINAL, REPLACEMENT);
}

export default function rewriteSystemIntro(pi: ExtensionAPI) {
  // Forced/opaque prompt text (legacy path).
  pi.on("before_agent_start", (event) => {
    const systemPrompt = rewriteIntro(event.systemPrompt);
    return systemPrompt === event.systemPrompt ? undefined : { systemPrompt };
  });

  // Structured prompt: the first sentence lives in the `preamble` section.
  pi.on("context_with_system", (event) => {
    let changed = false;
    const messages = event.messages.map((message) => {
      if (message.role !== "system") return message;
      const preamble = message.sections?.preamble;
      const content = typeof message.content === "string" ? rewriteIntro(message.content) : message.content;
      const nextPreamble = typeof preamble === "string" ? rewriteIntro(preamble) : preamble;
      if (content === message.content && nextPreamble === preamble) return message;
      changed = true;
      return {
        ...message,
        content,
        ...(message.sections ? { sections: { ...message.sections, preamble: nextPreamble } } : {}),
      };
    });
    if (changed) return { messages };
  });
}

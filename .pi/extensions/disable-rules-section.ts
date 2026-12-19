import type { BuildSystemPromptOptions, ExtensionAPI } from "@earendil-works/pi-coding-agent";

// Pi renders sections as `<rules>\n...\n</rules>` at line start, separated by blank lines.
const RENDERED_RULES_SECTION = /^<rules>\n[\s\S]*?\n<\/rules>(?:\n\n|$)/gm;

export default function disableRulesSection(pi: ExtensionAPI) {
  // Pi has no option to skip the rules section (it is built from tool and prompt guidelines).
  let runOptions: BuildSystemPromptOptions | undefined;

  pi.on("before_agent_start", (event) => {
    // Do not strip yet: handlers after this one (pi-ipython loads after local extensions) still
    // read the section, e.g. "systemPrompt.ipythonAfter": ["rules"]. Keep the run's options instead;
    // Pi stores this object as the run's prompt options.
    runOptions = event.systemPromptOptions;
  });

  // agent_start is awaited after the whole before_agent_start chain and before the first request.
  // Pi projects forceSystemPrompt at request time and copies it into later turns' options.
  const stripForcedPrompt = () => {
    if (runOptions?.forceSystemPrompt !== undefined) {
      runOptions.forceSystemPrompt = runOptions.forceSystemPrompt.replace(RENDERED_RULES_SECTION, "");
    }
  };
  pi.on("agent_start", stripForcedPrompt);
  pi.on("context", stripForcedPrompt);

  pi.on("context_with_system", (event) => {
    // Without a forced prompt the structured sections are sent: strip the section from the
    // leading message and later patches without changing the tool declarations.
    let changed = false;
    const messages = event.messages.map((message) => {
      if (message.role !== "system" || !message.sections || !Object.hasOwn(message.sections, "rules")) {
        return message;
      }
      const sections = { ...message.sections };
      delete sections.rules;
      changed = true;
      return { ...message, sections };
    });
    if (changed) return { messages };
  });
}

/**
 * save-conversation
 *
 * Save the conversation as Markdown, including only:
 *   - all user messages
 *   - the LAST assistant message before each subsequent user message (or the end of the branch)
 *
 * Example: U1 → A1 → A2 → A3 → U2 → A4 → A5 → A6 → A7
 *   => save: U1, A3, U2, A7
 *
 * Commands:
 *   /save-conversation [path]   Save now (default: .pi/conversations/<sessionId>.md)
 *   /save-conversation-full [path]  Save all user/assistant messages in the session
 *   /save-last-message [path]      Save the last assistant message in the current branch
 *   /save-conversation-auto     Toggle automatic saving whenever the agent finishes
 */
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";

type Block = { type?: string; text?: string };
type Msg = { role: "user" | "assistant"; content: unknown };
type Entries = ReturnType<ExtensionContext["sessionManager"]["getEntries"]>;
type Turn = { user: Msg; assistant?: Msg };

function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return (content as Block[])
    .filter((b) => b?.type === "text" && typeof b.text === "string")
    .map((b) => b.text!)
    .join("\n");
}

function collectMessages(entries: Entries): Msg[] {
  const messages: Msg[] = [];
  for (const entry of entries) {
    if (entry.type !== "message") continue;
    const msg = entry.message;
    if (msg.role === "user" || msg.role === "assistant") messages.push(msg);
  }
  return messages;
}

/** Group the branch into turns: each user message + the last assistant message in that turn. */
function collectTurns(messages: Msg[]): Turn[] {
  const turns: Turn[] = [];
  for (const msg of messages) {
    if (msg.role === "user") {
      turns.push({ user: msg });
    } else if (turns.length > 0) {
      // Keep overwriting so only the last assistant message of the turn remains.
      // Skip messages without text (e.g. aborted with only a tool call) if one with text already exists.
      const cur = turns[turns.length - 1];
      if (textOf(msg.content).trim() || !cur.assistant) cur.assistant = msg;
    }
  }
  return turns;
}

function toMarkdown(turns: Turn[], title: string): string {
  const out: string[] = [`# ${title}`, ""];
  turns.forEach((t, i) => {
    out.push(`## User ${i + 1}`, "", textOf(t.user.content).trim() || "_(no text content)_", "");
    if (t.assistant) {
      out.push(`## Assistant ${i + 1}`, "", textOf(t.assistant.content).trim() || "_(no text content)_", "");
    }
    out.push("---", "");
  });
  return out.join("\n");
}

function fullMarkdown(messages: Msg[], title: string): string {
  const out = [`# ${title}`, ""];
  for (const [i, msg] of messages.entries()) {
    const role = msg.role === "user" ? "User" : "Assistant";
    const text = textOf(msg.content);
    out.push(`## ${role} ${i + 1}`, "", text.trim() ? text : "_(no text content)_", "", "---", "");
  }
  return out.join("\n");
}

export default function (pi: ExtensionAPI) {
  let autoSave = false;

  function save(ctx: ExtensionContext, target?: string, full = false): string | undefined {
    const session = ctx.sessionManager;
    const messages = collectMessages(full ? session.getEntries() : session.getBranch());
    const sessionId = session.getSessionId();
    const title = session.getSessionName() || `Conversation ${sessionId}`;
    let markdown: string;
    if (full) {
      if (messages.length === 0) return undefined;
      markdown = fullMarkdown(messages, title);
    } else {
      const turns = collectTurns(messages);
      if (turns.length === 0) return undefined;
      markdown = toMarkdown(turns, title);
    }

    const rel = target?.trim() || join(".pi", "conversations", `${sessionId}${full ? "-full" : ""}.md`);
    const file = isAbsolute(rel) ? rel : join(ctx.cwd, rel);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, markdown, "utf-8");
    return file;
  }

  function registerSaveCommand(name: string, description: string, full = false) {
    pi.registerCommand(name, {
      description,
      handler: async (args, ctx) => {
        try {
          const file = save(ctx, args, full);
          if (file) ctx.ui.notify(`Saved: ${file}`, "info");
          else ctx.ui.notify("No messages to save", "warning");
        } catch (err) {
          ctx.ui.notify(`Failed to save: ${err}`, "error");
        }
      },
    });
  }

  registerSaveCommand("save-conversation", "Save user messages and the last assistant message of each turn as Markdown");
  registerSaveCommand("save-conversation-full", "Save all user/assistant messages in the session, excluding tool input/output", true);

  pi.registerCommand("save-last-message", {
    description: "Save the last assistant message to a file (default: .pi-last-response.md)",
    handler: async (args, ctx) => {
      const last = collectMessages(ctx.sessionManager.getBranch()).findLast((msg) => msg.role === "assistant");
      const text = last ? textOf(last.content) : "";
      if (!text) {
        ctx.ui.notify("No assistant message found", "warning");
        return;
      }

      const target = args.trim() || ".pi-last-response.md";
      const file = isAbsolute(target) ? target : join(ctx.cwd, target);
      try {
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, text, "utf-8");
        ctx.ui.notify(`Saved to ${file}`, "info");
      } catch (err) {
        ctx.ui.notify(`Failed to save: ${err}`, "error");
      }
    },
  });

  pi.registerCommand("save-conversation-auto", {
    description: "Toggle automatic conversation saving after the agent finishes",
    handler: async (_args, ctx) => {
      autoSave = !autoSave;
      ctx.ui.notify(`Auto-save conversation: ${autoSave ? "ON" : "OFF"}`, "info");
    },
  });

  // agent_settled: Pi will not continue running, so the last assistant message is the final message.
  pi.on("agent_settled", async (_event, ctx) => {
    if (!autoSave) return;
    try {
      save(ctx);
    } catch (err) {
      ctx.ui.notify(`Auto-save failed: ${err}`, "error");
    }
  });
}

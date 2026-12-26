import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const RETRY = "retry-marker";

/** /retry: re-send the current context after a failed or aborted response, without adding to it. */
export default function (pi: ExtensionAPI) {
	// A run can only be started by a message, so start it with a marker the model never sees.
	pi.on("context", (event) => ({
		messages: event.messages.filter((m) => m.role !== "custom" || m.customType !== RETRY),
	}));

	pi.registerCommand("retry", {
		description: "Retry the last failed or aborted response without adding a message",
		handler: async (_args, ctx) => {
			if (!ctx.isIdle()) return ctx.ui.notify("Agent is still running", "warning");

			const last = ctx.sessionManager.getBranch().findLast((e) => e.type === "message");
			const message = last?.type === "message" ? last.message : undefined;
			if (!message || (message.role === "assistant" && !["error", "aborted"].includes(message.stopReason))) {
				return ctx.ui.notify("Nothing to retry", "info");
			}

			pi.sendMessage({ customType: RETRY, content: [], display: false }, { triggerTurn: true });
		},
	});
}

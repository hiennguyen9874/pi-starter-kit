import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const USAGE = "Usage: /sleep <duration> - <message or slash command> (e.g. /sleep 30s - Say hi), or /sleep cancel";
const UNIT_MS: Record<string, number> = { ms: 1, s: 1_000, m: 60_000, h: 3_600_000 };
const MAX_DELAY_MS = 2_147_483_647; // Node's setTimeout limit.

export default function (pi: ExtensionAPI) {
	const pending = new Set<ReturnType<typeof setTimeout>>();

	function cancelPending() {
		const count = pending.size;
		for (const timer of pending) clearTimeout(timer);
		pending.clear();
		return count;
	}

	pi.on("session_shutdown", () => {
		cancelPending();
	});

	pi.registerCommand("sleep", {
		description: "Send a message, skill, or prompt after a delay; /sleep cancel clears pending sends",
		handler: async (args, ctx) => {
			if (!ctx.hasUI) throw new Error("/sleep needs a running Pi session (interactive or RPC).");

			const input = args.trim();
			if (input === "cancel") {
				const count = cancelPending();
				ctx.ui.notify(count ? `Cancelled ${count} pending send(s).` : "No pending sends.", "info");
				return;
			}

			const match = /^((\d+(?:\.\d+)?)(ms|s|m|h))\s+-\s+([\s\S]+)$/.exec(input);
			if (!match) {
				ctx.ui.notify(USAGE, "warning");
				return;
			}

			const [, duration, amount, unit, text] = match;
			const delay = Math.ceil(Number(amount) * (UNIT_MS[unit] ?? 0));
			if (delay < 1 || delay > MAX_DELAY_MS) {
				ctx.ui.notify("Delay must be positive and no longer than about 24.8 days.", "warning");
				return;
			}

			const timer = setTimeout(async () => {
				try {
					await ctx.waitForIdle();
				} catch (error) {
					if (pending.delete(timer)) ctx.ui.notify(`Unable to send: ${String(error)}`, "error");
					return;
				}
				// The session may have closed or the user may have cancelled while we waited.
				if (!pending.delete(timer)) return;

				// Let Pi expand /skill:name and /template, including their arguments.
				// followUp covers a new turn starting during prompt submission.
				pi.sendUserMessage(text, { expandPromptTemplates: true, deliverAs: "followUp" });
			}, delay);

			pending.add(timer);
			ctx.ui.notify(`Scheduled in ${duration}. Use /sleep cancel to cancel pending sends.`, "info");
		},
	});
}

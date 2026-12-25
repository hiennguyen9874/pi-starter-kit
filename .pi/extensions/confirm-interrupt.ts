/**
 * Confirm Interrupt Extension
 *
 * Asks before the interrupt key (Escape by default) stops running work: an agent run and its tools,
 * a retry, a compaction, or a `!` command. When Pi is idle, Escape works as usual.
 *
 * Load it after extensions that replace the editor (such as command-history), because it wraps the
 * editor that is configured when its session_start handler runs.
 */

import {
	createLocalBashOperations,
	CustomEditor,
	type ExtensionAPI,
	getAgentDir,
	SettingsManager,
} from "@earendil-works/pi-coding-agent";

const BUSY_POLL_MS = 200;

export default function (pi: ExtensionAPI) {
	let userBashCount = 0;
	let closeDialog: (() => void) | undefined;

	pi.on("session_start", (_event, ctx) => {
		if (ctx.mode !== "tui") return;

		const isBusy = () => userBashCount > 0 || !ctx.isIdle();

		async function confirmInterrupt(interrupt: () => void) {
			const controller = new AbortController();
			// Close the dialog once the work ends, so a late "Yes" cannot stop something else.
			const timer = setInterval(() => {
				if (!isBusy()) controller.abort();
			}, BUSY_POLL_MS);
			closeDialog = () => {
				clearInterval(timer);
				controller.abort();
			};
			try {
				const confirmed = await ctx.ui.confirm("Stop the running task?", "Enter selects, Escape keeps it running.", {
					signal: controller.signal,
				});
				if (confirmed && !controller.signal.aborted && isBusy()) interrupt();
			} finally {
				clearInterval(timer);
				closeDialog = undefined;
			}
		}

		const previous = ctx.ui.getEditorComponent();
		ctx.ui.setEditorComponent((tui, theme, keybindings) => {
			const editor =
				previous?.(tui, theme, keybindings) ?? new CustomEditor(tui, theme, keybindings, { embedWorkingStatus: true });
			const handleInput = editor.handleInput.bind(editor);
			editor.handleInput = (data: string) => {
				const autocompleteOpen = (editor as Partial<CustomEditor>).isShowingAutocomplete?.() ?? false;
				if (!keybindings.matches(data, "app.interrupt") || autocompleteOpen || !isBusy()) {
					handleInput(data);
					return;
				}
				// Replaying the key keeps Pi's own behavior, such as restoring queued messages to the editor.
				if (!closeDialog) void confirmInterrupt(() => handleInput(data));
			};
			return editor;
		});
	});

	// ctx.isIdle() ignores `!` commands, so count them by wrapping Pi's default shell backend.
	pi.on("user_bash", (event, ctx) => {
		if (ctx.mode !== "tui") return;
		const settings = SettingsManager.create(event.cwd, getAgentDir(), { projectTrusted: ctx.isProjectTrusted() });
		const local = createLocalBashOperations({ shellPath: settings.getShellPath() });
		return {
			operations: {
				...local,
				async exec(command, cwd, options) {
					userBashCount++;
					try {
						return await local.exec(command, cwd, options);
					} finally {
						userBashCount--;
					}
				},
			},
		};
	});

	pi.on("session_shutdown", () => closeDialog?.());
}

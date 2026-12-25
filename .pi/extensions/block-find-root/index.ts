/**
 * Block Find Root Extension
 *
 * Puts a `find` wrapper (bin/find) first on PATH, so `find` refuses to search from `/`
 * in the `bash` and `ipython` tools. It checks the resolved directory at run time.
 * This guards against accidents, not a sandbox: `/usr/bin/find`, `du`, `rg` or
 * Python's `os.walk` are not affected. POSIX only.
 */

import { delimiter } from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (_pi: ExtensionAPI) {
	if (process.platform === "win32") return;

	const binDir = fileURLToPath(new URL("./bin", import.meta.url));
	const others = (process.env.PATH ?? "").split(delimiter).filter((dir) => dir && dir !== binDir);
	// Child processes, including the IPython Kernel, inherit this.
	process.env.PATH = [binDir, ...others].join(delimiter);
}

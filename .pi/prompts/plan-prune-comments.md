---
description: Map a source tree into manageable prune-comments phases
argument-hint: "[source directory; defaults to app/src/]"
---

Plan a phased `prune-comments` run; this invocation is exploration only.

1. **Inventory.** Use the requested source director. If it does not exist, ask for the scope. Inventory all files recursively, including nested and hidden files; identify source files, tests, generated or vendored files, and other non-source files. Report any exclusions and their reasons. Record file and line counts by directory and language so the entire tree is accounted for.
2. **Map.** Inspect the tree, module boundaries, representative code, imports and related tests to identify cohesive clusters and dependencies. Investigate large or mixed directories further until each proposed cluster has a clear boundary and purpose. Estimate review effort using file and line counts and, where practical, comment density; distinguish estimates from measured counts.
3. **Partition.** Propose an ordered sequence of manageable phases, aiming for 4–5 if the size and cohesion support it. Split oversized modules and use more phases if needed; keep related code together where practical. Give each phase exact paths or unambiguous include/exclude patterns, its purpose, size, dependencies and reason for its position. Ensure every in-scope source file belongs to exactly one phase, with no overlaps; explain how tests and excluded files are handled. Check the partition against the inventory and report any uncertainty.
4. **Hand off.** Create a fresh temporary directory and save an `index.md` with the inventory summary, exclusions, coverage check and ordered phases. Save one self-contained `phase-<number>.md` prompt per phase with its exact scope and exclusions, purpose, size, dependencies and a pointer to `.pi/prompts/prune-comments-phase.md` for execution. Include the repository root and index path so each prompt can be used in a fresh session. Report the absolute paths to the index and every phase prompt, and present the inventory summary and numbered phases. Stop for user selection; leave source files unchanged and do not run the pruning workflow yet.

User request:
$ARGUMENTS

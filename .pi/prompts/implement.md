---
description: Implement one ticket against its acceptance criteria and leave it uncommitted
argument-hint: "<ticket or URL> [parent spec; constraints]"
---

1. **Scope.** Find the repo's tracker guidance from its agent instructions. Fetch each distinct ticket or parent once; read the child criteria, the relevant parent sections, and linked decisions. Keep full responses available on demand rather than printing comment histories. Check any explicit dependency or acceptance gate. The child ticket defines the slice; ask about conflicts that change its expected behavior, and report gates that remain unmet.
2. **Implement.** Inspect the index, worktree, and repo guidance for the affected files. Preserve unrelated edits. Map each criterion to an observable check; reuse existing fixtures and seams. For stateful behavior, test the transition where the guarantee matters (e.g. zero vs. partial progress, before vs. after a deadline, or a changed session). Update the affected docs.
3. **Hand off.** Run the repo's applicable checks. Report the ticket and spec links, changed files, each criterion's evidence or gap, material decisions, and sources actually used. Name the commands and results; distinguish worktree checks from commit-pinned evidence and separate local, build, and deployed/device checks where applicable. Keep failed, skipped, pending, and unrun checks explicit. Leave the changes uncommitted.

User Request:
$ARGUMENTS

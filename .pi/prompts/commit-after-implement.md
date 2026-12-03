---
description: Commit a ticket implementation and publish its handoff only on request
argument-hint: "[ticket; parent spec; optional push destination or comment request]"
---

1. **Commit.** Recover the ticket, spec, changed files, and validation from the implementation handoff. Inspect both staged and unstaged changes. Confirm the proposed commit contains only this implementation; if unrelated hunks cannot be safely separated, ask. Follow the repo's commit conventions and reference the ticket without auto-closing it unless closure is requested. Record the full SHA.
2. **Validate.** Reuse results only for the scope and revision they tested. When full-suite evidence is required for the commit, use the repo's pinned validation command or run its normal checks in an isolated snapshot of the SHA. A worktree run or a passing isolated retry does not establish a green full suite for that SHA.
3. **Publish.** Push or comment only as requested. Verify the remote, branch, and full outgoing commit range before pushing; ask before publishing unrelated commits. Recheck the ticket before posting. Follow the repo's handoff format, or include ticket, full SHA, authoritative spec link, criterion-to-evidence mapping, changed-file links, sources used, material decisions, and gaps. Label validation by scope and status. If an authorized comment is posted with validation pending, keep its URL and update that comment when the result is available.

Return the SHA and verified publication links. Leave review and ticket state or labels unchanged unless requested.

User Request:
$ARGUMENTS

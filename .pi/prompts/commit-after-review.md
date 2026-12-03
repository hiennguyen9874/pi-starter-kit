---
description: Commit review fixes and publish the review record only on request
argument-hint: "[ticket; parent spec; optional push destination or comment request]"
---

1. **Commit.** Verify the child ticket, reviewed SHA, and approved fix scope against the review and fix handoffs. Inspect the index and worktree; commit only the review fixes, leaving unrelated changes intact. Follow repo conventions, reference the child without auto-closing it unless requested, and keep the reviewed commit and fix commit distinct.
2. **Validate.** Attribute checks to the revision or worktree they tested. If final full-suite evidence is required, use the repo's pinned check or an isolated snapshot of the fix SHA. Report exact results, including failures, skips, timeouts, and pending runs; separate local, build, and deployed/device evidence where applicable.
3. **Publish.** Push or comment only as requested. Verify the remote, branch, and entire outgoing range before pushing; ask before publishing unrelated commits. Verify tracker targets. Use the repo's handoff format and include both SHAs, each finding's disposition, validation, and open items on the child. Post a short linked summary on the parent only if requested. Keep the comment URLs and update those same comments when any pending validation finishes.

Return the fix SHA and verified publication links. Leave further review and ticket state changes to an explicit request.

User Request:
$ARGUMENTS

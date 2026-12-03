---
description: Fix approved findings and verify them in this session
argument-hint: "[all findings, finding IDs, or a review link]"
---

1. **Select.** Recover the review report, its reviewed SHA and ticket, and the findings the user approved. Ask if the report or selection is unclear. Check each finding against the current code before editing; record findings that no longer apply. Leave behavior that needs a spec decision open with the exact question to resolve.
2. **Fix.** Work locally in this session without subagents or a new review. Preserve unrelated edits. Make the smallest scoped fix and add a focused regression at the failing seam where practical. Prefer an assertion that distinguishes the old behavior from the fix over a wider timing margin.
3. **Verify.** Run the repo's applicable checks. Map every selected finding to a disposition (fixed, already resolved, or still open), files, and check evidence. Keep failures visible even if a focused rerun passes. Leave the fixes uncommitted.

User Request:
$ARGUMENTS

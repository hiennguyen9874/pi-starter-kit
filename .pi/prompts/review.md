---
description: Review a pinned change for standards and spec fidelity without editing it
argument-hint: "[ticket; parent spec; commit, range, or last commit; focus]"
skills:
  - code-review
  - ponytail
  - ponytail-review
---

1. **Pin.** For “last commit”, resolve HEAD once and review that commit against its parent. For an explicit range, resolve both ends. For a ticket alone, use its verified implementation handoff. If a merge or a mismatch makes the target ambiguous, verify the intended diff or ask. Use the pinned revisions for source inspection and any commit-level checks.
2. **Gather.** Find the repo's tracker and reviewer guidance from its agent instructions. Reuse available issue data; otherwise fetch each distinct ticket or parent once. Select the child criteria, relevant parent clauses, and linked decisions or evidence. A handoff describes the implementation; it does not rewrite the spec.
3. **Review.** Use `code-review` for separate Standards and Spec passes. Run them in parallel if subagents are available and permitted; otherwise do both locally. Give reviewers the pinned diff, relevant rules and excerpts, and links instead of whole histories. Keep one owner for test runs. Use the repo's pinned check or an isolated snapshot for new commit-level validation; preserve any failed or timed-out result.

Report each finding with severity, file:line, concrete impact, and the cited rule or requirement. List checks independently run, checks cited from the handoff, and what remains unverified. Stop at the report; `/fix` takes approved findings. Leave source, Git history, and tracker unchanged.

User Request:
$ARGUMENTS

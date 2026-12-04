---
name: prune-comments
description: "Weed code comments with Comment Sicko: delete tautologies, fix the workarounds they excuse, encode constraints, move decisions to ADRs, ratchet the rest."
disable-model-invocation: true
---

# Prune comments

Comments are **weeds**: agents copy what already exists, so one workaround comment seeds the same hack across the codebase. Pull each weed by its root. Code and structure carry the truth; prose survives only about things we cannot change.

Comment Sicko, a reviewer that never wrote the code, does the hunting. Its agent file holds its kill rules and keep exceptions; pass it the scope and leave the rules there.

## Scope

Use the caller's files, directory, or diff. Otherwise use the current diff against the base branch, default `main`, including the working tree. Every edit stays inside the scope.

**Plan mode**: when the caller asks for a plan, run steps 1–3, report the buckets with a refactor-vs-delete recommendation per item, and stop.

## Steps

1. **Baseline.** Count comment lines in scope, per file. Done when a per-file count is recorded for the final estimate.
2. **Hunt.** Spawn the `comment-sicko` subagent through the `Agent` tool with the scope. For a large scope, swarm: split by directory into slices and spawn one Sicko per slice in parallel. Done when every slice has returned a report.
3. **Audit and bucket.** Inspect each report and its diff. Reject application-code edits, scope escapes, deletions of real keep-exception comments, misstated `MUST KILL` reasons, and flags that treat intentional code as guilty. Our-code surprises stay `MUST KILL`; the comment stays deleted. Catch suppressions Sicko missed (`eslint-disable`, `@ts-ignore`, `# type: ignore`, `noqa`, …); one that hides a correctness or safety rule is an excuse. Before accepting a thin `IMPORTANT` / `do not remove` verdict either way, trace its symbol or run `/why` on it. Ambiguous kill: stays dead. Ambiguous keep: dies. For a rejected report, revert it and rerun that slice once with the failure named; a second rejection goes in the report as open. Sort every accepted finding into one bucket:
   - **Tautology**: restates the code. Delete.
   - **Stale**: describes code or behaviour that no longer exists. Delete.
   - **Excuse**: explains a workaround or hack. Delete and fix (step 4).
   - **Constraint**: `do not remove`, `do not change wording`, `talk to X first`. Encode (step 5).
   - **Decision record**: a non-obvious choice about our code, confirmed by `/why`. Move to an ADR, then delete.
   - **Keep**: legal header, public API contract, issue link, or a gotcha forced by a vendor, platform, or protocol, proven live today.

   Done when every comment in scope sits in exactly one bucket.
4. **Fix excuses at the root.** Trivial ones directly: delete the dead path, drop the parameter, use the real API, rename or extract until the code reads without prose. Otherwise land the smallest in-scope root-cause fix and remove the named workaround. When the root lies outside the scope, file an issue (`gh issue create` when available, else a drafted issue in the report) naming the hack and every site that copied it. Fix causes; leave symptom guards out. Done when every excuse is fixed or has an issue.
5. **Encode constraints.** Offer the cheapest enforcement in scope: type, runtime check, test, or CI lint. Wait for interactive approval; unattended runs need the caller's pre-approval. Approved: encode, then delete the comment. Declined: delete it and report the constraint as unenforced. Done when every constraint is encoded or reported.
6. **Record decisions.** Write each decision record into the repo's ADR directory (find it; propose `docs/adr/` if none), one ADR per decision: context, decision, consequences, with `/why` citations. Delete the comment. Done when each one has an ADR path.
7. **Ratchet.** Offer a lint rule that bans comments in scope outside the keep list. Make it a ratchet: a committed per-file baseline of remaining comment counts that CI lets fall, never rise, so leftover comments can go in later passes. Wire it in on approval. Done when the ratchet is wired or declined.
8. **Report.** Lines shed versus the step-1 baseline (and remaining count with projected total if every non-keep goes), per-bucket counts, rejected and rerun reports, fixes, issues filed, encodings offered and landed, unenforced constraints, ADRs written, ratchet status, and other open work.

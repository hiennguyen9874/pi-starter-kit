---
name: no-prose
description: Replace agent-facing prose in AGENTS.md and docs/agents/ with lints, tests, and types; prune the rest and optionally prove survivors by ablation.
disable-model-invocation: true
---

# No prose

Unstructured agent-facing text is a liability until it proves otherwise. Move every rule that code can carry into code, delete what the repository already says, and keep only concise judgment the checks cannot catch.

**Scope** defaults to root `AGENTS.md` and `docs/agents/**`. Widen it only to paths the caller names.

**Mode** is *edit* by default. When the caller says "audit", run steps 1–3 and report the proposed encodings and deletions with zero file changes.

## Leading words

- **claim**: one instruction or fact, the unit you classify. Split files into claims; keep a coherent block together when splitting would lose its meaning.
- **encode**: turn a claim into a lint, compiler check, typed API, or test, then delete the claim's prose completely.
- **red**: the new check fails on a real violation. A check that never went red proves nothing.
- **survivor**: a claim still in prose after encoding and pruning.
- **resident**: loaded on every task (root `AGENTS.md`). Resident text pays context on every turn.

## Rubric

Give every claim exactly one disposition:

| Disposition | Test | Action |
| --- | --- | --- |
| **restates** | A fresh session recovers it with a few tool calls: code, types, manifests, scripts, config, CI, `--help`, directory layout, generic good practice, rules an existing linter or compiler already enforces. | Delete. |
| **stale** | Contradicted by current code, paths, commands, or policy. | Delete. |
| **enforceable** | A machine can decide pass/fail: naming, imports, layering, forbidden APIs, file placement, required fields, formatting, command ordering a script can wrap. | Encode, then delete. |
| **judgment** | Needs human-like judgment and changes behavior versus the model's default: rationale, non-obvious gotchas, trade-off preferences, non-standard workflows. | Keep, concise, in one home. |
| **conflict** | Two claims would drive materially different behavior. | Ask the user which wins. |

Operational, runtime, security, and policy guardrails stay as prose until a real check replaces them and goes red. Verify every factual claim against current repository sources; when you cannot, mark it uncertain and keep it.

## Steps

### 1. Inventory

List every in-scope file with its byte size and the total. Read each fully and split it into claims.

**Done when** every in-scope file is listed with bytes, and every claim is recorded with its source file.

### 2. Classify

Apply the rubric claim by claim. Compare meanings, not wording: two files saying one thing are one claim with a duplicate to delete.

**Done when** every claim has one disposition and a one-line reason; every conflict is put to the user.

### 3. Encode

For each enforceable claim, in order of preference:

1. Configure a linter, formatter, or compiler setting the repository already uses.
2. Add a test or a typed API inside the existing test and build setup.
3. Add a small script wired into an existing check command.

Ask the user before adding a dependency, a new tool, or a new CI job. Write lint and test messages that name the replacement ("use `fooClient` from `lib/api`"), so the error itself teaches the fix.

Prove each check: introduce a real violation, watch it go **red**, revert, watch it pass. Then delete the claim's prose.

**Done when** every enforceable claim is either encoded with a red-then-green proof, or left in place with the reason (declined dependency, guardrail without a verified check).

### 4. Prune and place survivors

1. Delete every restates and stale claim, and every encoded claim's prose.
2. Place each judgment claim in one home:
   - **resident** in `AGENTS.md` when nearly every task needs it;
   - otherwise in a task-named file under `docs/agents/`, reached by a one-line pointer in `AGENTS.md` whose leading word names the task that should trigger it.
3. Rewrite survivors as short positive rules. Write the target behavior; keep prohibitions only for hard guardrails, paired with the positive target.
4. Remove empty files and pointers to deleted files.

**Done when** every survivor has exactly one home, every pointer resolves, and no file holds only derivable content.

### 5. Report and offer the eval

Report:

- bytes per file and total, before and after;
- encoded claims with the check that now carries each;
- deleted claims grouped by disposition, quoting notable ones;
- survivors with their home;
- unresolved conflicts, uncertain facts, declined encodings.

If the only survivors are concise guardrails or no prose survives, stop here. Otherwise offer the ablation eval in [EVAL.md](EVAL.md) with its cost (conditions × replicates × tasks agent runs plus judging), and run it only after the user approves.

**Done when** the report covers every item above and the user has accepted or declined the eval.

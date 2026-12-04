---
name: prune-agent-docs
description: Prune AGENTS.md and docs/agents/ down to concise judgment the repository cannot express; edits those docs only, optionally proves survivors by ablation.
disable-model-invocation: true
---

# Prune agent docs

Unstructured agent-facing text is a liability until it proves otherwise: every line costs context and can steer the agent wrong. Delete what the repository already says, keep only concise judgment, and hand enforceable rules to the user as **encoding candidates**.

**Scope** is root `AGENTS.md` and `docs/agents/**`, plus any paths the caller names. Edit only files in scope; code, lint config, tests, and CI stay untouched. Report conflicts with instruction files outside scope (`CLAUDE.md`, nested `AGENTS.md`, `.cursor/rules/**`) without editing them.

**Mode** is *edit* by default. When the caller says "audit", run steps 1–2 and report the proposed deletions and placements with zero file changes.

## Leading words

- **claim**: one instruction or fact, the unit you classify. Keep a coherent block as one claim when splitting would lose its meaning.
- **resident**: loaded on every task (root `AGENTS.md`). Resident text pays context on every turn.
- **disclose**: move a claim into a task-named file under `docs/agents/`, reached by a one-line pointer in `AGENTS.md`.
- **survivor**: a claim still in prose after pruning.
- **encoding candidate**: a survivor a machine could check. It stays as prose here and is listed for `/no-prose` or the user to encode later.

## Rubric

Give every claim exactly one disposition:

| Disposition | Test | Action |
| --- | --- | --- |
| **restates** | A fresh session recovers it with a few tool calls: code, types, manifests, scripts, config, CI, `--help`, directory layout. | Delete. |
| **no-op** | The model already does it by default: generic good practice, "write clean code", "add tests". | Delete. |
| **enforced** | An existing linter, formatter, compiler setting, test, or CI step already fails on a violation. Cite the config line or test. | Delete. |
| **stale** | Contradicted by current code, paths, commands, or policy. | Delete. |
| **duplicate** | Same meaning as another claim, in any wording or file. | Keep one home, delete the rest. |
| **candidate** | A machine could decide pass/fail (naming, imports, layering, forbidden APIs, file placement), but no check exists yet. | Keep in its shortest form; list as encoding candidate. |
| **judgment** | Changes behavior versus the default: rationale, non-obvious gotchas, trade-off preferences, non-standard commands or workflows. | Keep, concise. |
| **conflict** | Two claims would drive materially different behavior. | Ask the user which wins. |

A command is judgment, not restates, when its required flags, ordering, environment, or wrapper cannot be inferred from the repository. Operational, runtime, security, and policy guardrails stay unless you can cite the existing check that enforces them. Verify every factual claim against current repository sources; when you cannot, mark it uncertain and keep it.

## Steps

### 1. Inventory

List every in-scope file with its byte size and the total. Read each fully and split it into claims. For every file under `docs/agents/`, search the repository's skills and instruction files for its path: a file another skill reads by path keeps that path.

**Done when** every in-scope file is listed with bytes and its consumers, and every claim is recorded with its source file.

### 2. Classify

Apply the rubric claim by claim, checking the repository for each restates, enforced, and stale verdict. Compare meanings, not wording.

**Done when** every claim has one disposition and a one-line reason with its evidence, and every conflict is put to the user.

### 3. Prune and place survivors

1. Delete every claim whose action is delete.
2. Place each survivor in one home:
   - **resident** in `AGENTS.md` when nearly every task needs it, or when it is a single short rule that a separate file would only hide;
   - otherwise **disclose** it into a task-named file under `docs/agents/`, reusing an existing file whose task boundary still fits. The pointer's leading word names the task that should trigger reading it.
3. Rewrite survivors as short positive rules, following the **writing-for-agents** skill. Keep prohibitions only for hard guardrails, paired with the positive target.
4. Remove files left empty and pointers to removed files, except files another skill consumes by path.

**Done when** every survivor has exactly one home, every pointer resolves, every consumed path still exists, and no in-scope file holds only deletable content.

### 4. Report and offer the eval

Report:

- bytes per file and total, before and after;
- deleted claims grouped by disposition, quoting notable ones;
- survivors with their home;
- encoding candidates, each with the check that could carry it (lint rule, test, typed API);
- unresolved conflicts, uncertain facts, and out-of-scope conflicts.

If the only survivors are concise guardrails or nothing survives, stop here. Otherwise offer the ablation eval in [EVAL.md](EVAL.md) with its cost (conditions × replicates × tasks agent runs, plus judging), and run it only after the user approves.

**Done when** the report covers every item above and the user has accepted or declined the eval.

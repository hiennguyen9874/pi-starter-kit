---
name: arena
description: "Spawn N parallel candidates at the same task, pick a base, graft the strongest parts of the losers into it. Use for /skill:arena, 'arena this', 'throw it in the arena', or when one attempt at a non-trivial artifact would lock in the wrong shape."
disable-model-invocation: true
---


> **pstack on pi.** A pstack skill named here (in bold, in backticks, or as `/skill:<name>`) is the file `../<name>/SKILL.md`, beside this skill's folder. pstack skills are hidden from the skill catalog and you cannot type a slash command, so read that file and follow it.

# Arena

Open a todo list (the session's todo tool if one is loaded, otherwise a markdown checklist under `/tmp/pstack/<task-slug>/todo.md`) with one entry per phase (Frame, Fan out, Cross-judge, Pick, Graft, Verify) before launching anything.

## Phase A: Frame

Every candidate gets the same prompt, so the prompt is the contract.

1. State the artifact each candidate is producing.
2. Derive the rubric, 3-6 concrete gradeable criteria for what success looks like on *this* task. It is the picker's tool in Phase D. Candidates only see the task.
3. Spawn one runner per panel seat: `pstack-panel-1`, `pstack-panel-2`, and `pstack-panel-3`, by default `anthropic/claude-fable-5-2` high, `anthropic/claude-opus-5-5` high, and `opencode/gemini-4-neon` xhigh. Each seat's model is the `model:` line in `.pi/agents/<seat>.md`, and a seat with no `model:` line runs on the parent model. The `Agent` tool cannot set a model per spawn. If a seat's model is unavailable, drop the seat, keep at least two runners, and say so. A model's family is its `provider/` prefix plus the model name up to the version, so `anthropic/claude-fable-*`, `anthropic/claude-*`, and `opencode/gemini-*` are three families, and Fable counts as Claude for every vendor check. Spawn more for multiple design directions by repeating seats, and repeat one seat when the work is generation-bound, not judgment-sensitive.
4. Give each candidate its own output location (a git worktree where possible, otherwise `/tmp/arena-<slug>/candidate-<n>/`), per the **principle-separate-before-serializing-shared-state** principle skill.

## Phase B: Fan out

Spawn all N subagents in one message with the `Agent` tool, `run_in_background: true`, and each candidate's worktree as `worktree_path` when it has one, each with the task, the path to the shared grounding, its own output path, and instructions to produce the artifact and a short rationale naming the alternatives it considered and what it rejected.

If a candidate produces no output, proceed with N-1 and note the dropout.

## Phase C: Cross-judge

After all Phase B candidates complete, spawn one judge from the panel seats, in order `pstack-panel-2`, `pstack-panel-3`, `pstack-panel-1`, taking the first whose vendor (the provider of its `model:` line, with Fable counted as Claude) differs from the parent chat's. Tell it to stay read-only: it reads the candidates and writes nothing. A seat with no `model:` line is the parent model and never judges. If you do not know the parent's model, use the first seat and say that the vendor check did not run. If the seat's model is unavailable, try the next qualifying seat or skip the judge, and say so. While you read in Phase D, the judge scores each candidate, by path label, on each rubric criterion and recommends a base.

## Phase D: Pick a base

Read every candidate end to end before picking. Score each against the rubric criterion by criterion, not on holistic feel, and compare with the cross-judge when Phase C ran one. Agreement on the base confirms the pick. Disagreement means one of you is biased or the rubric was ambiguous. Read both rationales before deciding.

Pick the base a future maintainer can extend most easily without breaking invariants. When two feel tied, prefer the cleaner boundary or smaller API, per the Laziness Protocol.

## Phase E: Graft

Walk each losing candidate once more for what is worth porting into the base, usually one or two things per candidate, not most of it. Fold each graft in by hand, per the **principle-redesign-from-first-principles** principle skill, so the result stays coherent under one mental model. Don't paste mechanically.

If the candidates converge on one shape, that is strong agreement. Note it and ship the consensus shape. No graft is needed. If they wildly diverge, Phase A was under-specified. Reframe and re-run rather than averaging the divergence.

## Phase F: Verify

Verify the synthesized artifact like any other output, per the **principle-prove-it-works** principle skill. If verification finds a problem the arena missed, either Phase A was wrong (re-frame and re-run) or a candidate caught it and you missed the graft (go back to Phase E). Don't paper over it.

## Outputs

One synthesized artifact, with a short synthesis note alongside naming the base and why, the cross-judge's verdict or that Phase C skipped the judge, each graft with its source candidate, what was rejected and why, any convergence or dropouts, and the verification result.

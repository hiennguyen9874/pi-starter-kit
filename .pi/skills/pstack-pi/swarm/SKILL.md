---
name: swarm
description: "Fan out N parallel workers, drain them, and return one report. Use for /skill:swarm, 'swarm this', or parallel coverage, races, gauntlets, and exploration."
disable-model-invocation: true
---


> **pstack on pi.** A pstack skill named here (in bold, in backticks, or as `/skill:<name>`) is the file `../<name>/SKILL.md`, beside this skill's folder. pstack skills are hidden from the skill catalog and you cannot type a slash command, so read that file and follow it.

# Swarm

## Start

Open a todo list (the session's todo tool if one is loaded, otherwise a markdown checklist under `/tmp/pstack/<task-slug>/todo.md`) with one entry per phase before launching anything.

1. Frame
2. Fan out
3. Aggregate
4. Report

## Phase A: Frame

1. State the done predicate and the artifact or report the swarm must return.
2. Choose the shape. Partition into slices, race N workers on identical briefs, or mix both. For a race or mixed shape, declare `first pass`, `rank all`, or `best-of` before spawning.
3. Spawn workers as `agent: "pstack-worker"`. Its model and reasoning level live in `.pi/agents/pstack-worker.md`, and the `Agent` tool cannot override them per spawn. For a model race, give each arm a type on a different model (`pstack-worker`, `pstack-agent`, or a `pstack-panel-*` seat), read each type's `model:` line, and name each arm's model up front. If a type's model is unavailable, fall back per the Subagents section of the **pstack-mode** skill and say so.
4. Give each worker its own writable output when it writes. When workers verify or measure commits, each brief names the exact SHAs. A measurement brief also names the method (sample count, what one sample is, order). The worker records both in its result.

## Phase B: Fan out

Spawn all N workers in one message with the `Agent` tool: `agent` from step 3 and `run_in_background: true`. Every worker runs on this computer. Give each worker that writes its own `git worktree` (`git worktree add /tmp/swarm-<slug>/worker-<n> <base>`) and pass it as `worktree_path`. When a worker must start from a non-default branch, create its worktree from that branch. Remove the worktrees after Phase C.

Every brief stands alone. Include the goal, scope, exact slice or race arm, how to verify, and what to report. Reports use `PASS`, `ISSUES`, or `BLOCKED` with evidence. A worker that can prove a defect reports `ISSUES` and lists every issue it can prove, not only the first.

If a worker drops out, proceed with N-1 and note it.

## Phase C: Aggregate

Read the terminal results. Drop a result that does not record the SHAs and method its brief names, and respawn that worker once. After a second miss, record a gap. A gap does not count as a pass. For coverage, every required slice needs a result. For a race, apply the selection rule declared up front. Use first pass, rank all, or best-of. Do not paste raw worker dumps.

## Phase D: Report

Return one consolidated in-chat report with a result table, issue one-liners, gaps or dropouts, and the race rule when used.

# Ablation eval

Prove which surviving prose earns its context. Every survivor is guilty until a blinded comparison shows it helps. The eval varies only `AGENTS.md` and `docs/agents/**`; worker diffs live in throwaway worktrees and never land.

## 1. Pre-register

Write `eval-plan.md` outside the repository and its worktrees, before any run:

- **Tasks**: 1–2 representative real tasks from this repository that touch the survivors, each with an objective rubric scored 0–10 and automated probe tests (stress cases, the failure modes the survivors guard against). Probe tests live with the plan, outside the repository.
- **Conditions**, as clean commits that differ only in the text under test:
  - **A**: full current `AGENTS.md` and `docs/agents/**`.
  - **B**: domain-only instructions (survivors about this repository's domain; generic workflow text removed).
  - **C**: minimal root `AGENTS.md` only (resident guardrails), zero `docs/agents/` files.
- **Prune rule**, default unless the user changes it now: drop the larger text set unless its median beats the smaller set by at least 2 points with zero probe regressions.
- **Models**: one worker model and one judge model from different vendors, both from the [pi-profile-subagent](../../coding-agent/pi-profile-subagent/SKILL.md) model table and confirmed available.

**Done when** the user has approved the plan; the plan is then frozen.

## 2. Run

Run 3 fresh replicates per condition per task. Each replicate gets its own clean `git worktree` at its condition's commit and one isolated worker, run as described in [pi-profile-subagent](../../coding-agent/pi-profile-subagent/SKILL.md): profile `minimal/minimal` (it keeps project context, so the worker loads the condition's `AGENTS.md`), `--no-session`, `--mode json`, working directory inside that worktree, same model, thinking level, and task prompt across all replicates. Save each JSON event stream as the raw transcript.

**Done when** every replicate has exited with its transcript, diff, and built artifacts captured, or is recorded as failed with its cause.

## 3. Audit transcripts

For every transcript, record which instruction files the worker actually opened through tool calls versus files only present in the system prompt. Flag leaks: reads of git history, sibling branches, other worktrees, other runs, or `eval-plan.md`. A leaked replicate is rerun or excluded, and reported either way.

**Done when** every replicate has an opened-files list and a leak verdict.

## 4. Grade blind

Grade diffs and built artifacts only. Strip branch names, commit SHAs, worktree paths, and agent notes, and shuffle replicate labels. Score each with the probe tests plus the judge model against the pre-registered rubric; counterbalance order for any pairwise comparison.

**Done when** every replicate has a probe pass rate and a judge score, with the label mapping revealed only after scoring.

## 5. Apply the rule

1. Report the scorecard for A, B, C: median, replicate spread, probe pass rate, and bytes per condition.
2. List docs never opened in any run, every leak or blinding defect, and each case where extra text helped or hurt.
3. Delete every doc or claim that fails the pre-registered prune rule, exactly as written.
4. Report every failure mode seen in two or more replicates as an encoding candidate with the check that could carry it; fix it in code, never with new prose.
5. Remove the eval worktrees and their branches.

**Done when** the scorecard is reported, the rule is applied to every condition, every recurring failure mode is listed as an encoding candidate, and no eval worktree or branch remains.

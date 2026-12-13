---
name: setup-pstack
description: Configure which models pstack's subagent types use and at what reasoning budget. Detects your available models and rewrites the model and thinking lines of the pstack agent files in .pi/agents. Use for /skill:setup-pstack, "configure pstack models", "pstack budget", or changing pstack's model choices.
---

> **pstack on pi.** A pstack skill named here (in bold, in backticks, or as `/skill:<name>`) is the file `../<name>/SKILL.md`, beside this skill's folder. pstack skills are hidden from the skill catalog and you cannot type a slash command, so read that file and follow it.

# Setup pstack

pstack picks a model by picking an agent type, because pi's `Agent` tool takes no model. Each type's `model:` and `thinking:` frontmatter lines in `.pi/agents/` are pstack's model configuration. This skill rewrites those lines and nothing else.

| Type | Role | Default model | Default thinking |
|---|---|---|---|
| `pstack-agent` | Code, prose, and judgment (feature, refactoring, bug-fix, perf-issue, hillclimb) | `anthropic/claude-opus-5-5` | `xhigh` |
| `pstack-worker` | Swarm workers, mechanical edits, verification | `anthropic/claude-opus-5-5` | `high` |
| `pstack-explorer` | Read-only exploration and record sweeps | `anthropic/claude-opus-5-5` | `high` |
| `pstack-panel-1` | Panel seat (arena, interrogate, cross-judge) | `anthropic/claude-fable-5-2` | `high` |
| `pstack-panel-2` | Panel seat | `anthropic/claude-opus-5-5` | `high` |
| `pstack-panel-3` | Panel seat | `opencode/gemini-4-neon` | `xhigh` |

`comment-sicko` belongs to the **no-comments** skill and keeps its own model. Leave it alone unless the user names it.

## Steps

### 1. Detect available models

Run `pi --list-models` and keep each row as `provider/model`, with its `thinking` column. That list is the dependable source. If the command fails, ask the user to paste the models they have. Never write a model you have not confirmed is available. `inherit` is always valid: it removes the `model:` line so the type runs on the parent chat model.

### 2. Load current state

For each type in the table, read `.pi/agents/<type>.md`. If a file is missing, copy it from `templates/agents/<type>.md` in this skill's folder and tell the user. Take its `model:` and `thinking:` lines as the current choices, and a missing `model:` line as `inherit`. Read the `# pstack-budget:` comment in `pstack-agent.md` as the current budget.

If `.pi/subagents-lite.json` or `~/.pi/agent/subagents-lite.json` sets `agent.default` or a per-type model for one of these types, it beats the file. Tell the user which types it overrides and that this skill does not change it.

### 3. Budget, map, and confirm

**(a) Ask for a budget.** Use `ask_user` when it is loaded, otherwise ask in chat. Offer these three options with these exact labels, and name the current budget when one is recorded. With none, say that `large` matches the defaults.

- `large — xhigh reasoning`
- `medium — high reasoning`
- `small — medium reasoning`

**(b) Apply it.** Each type's target thinking is its default thinking moved by the budget: `large` keeps it, `medium` lowers it one step, and `small` lowers it two steps, on the ladder `xhigh` > `high` > `medium` > `low`. A target at the bottom stays there. No type runs above `xhigh`. On a re-run, keep any model the user chose that differs from the default, and still move its thinking by the budget. A model whose `thinking` column says `no` gets no `thinking:` line.

**(c) Show the types and confirm.** Show every type with its model and thinking, marking any model not in the detected set as needing a choice. Ask whether to accept as-is or change specific types, offering the detected models plus `inherit`. The three panel seats should span at least two vendors (the provider prefix, with Fable counted as Claude), because the arena judge and second opinions need a seat from another vendor than the parent chat. Warn if they do not.

### 4. Validate

Every model written must be in the detected set. `inherit` always passes. If a chosen model is not available, ask again.

### 5. Write the files

In each `.pi/agents/<type>.md`, replace only the `model:` and `thinking:` frontmatter lines, or delete the `model:` line for `inherit`. Keep every other line and the body. In `pstack-agent.md`, write or replace one frontmatter comment line, `# pstack-budget: <label>`, right after `name:`. Writing the same choices twice gives the same files.

### 6. Confirm

Tell the user which files changed. `pi-subagents-lite` reads agent files when it spawns, so the change applies to the next spawn. If the `/agents` menu still shows the old model, run `/reload`. Re-running this skill updates the files.

### 7. Offer a verification skill (optional)

Check whether the project has a way to drive the real app for proof (a `verify-*` skill, or an existing harness). If not, offer once: "want a project-local verification skill, so agents can drive the app the way a user does and prove changes work? I can generate one with /skill:create-verification-skill." On yes, read and follow `../create-verification-skill/SKILL.md`. On no, move on without pushing.

### 8. Offer a formal verification skill (optional)

Check whether the project already has a formal verification skill (a project skill that runs a model checker, a proof, or another verifier against the code). If not, offer once: "want a formal verification skill, so agents can prove a key property of your code holds in every case in scope, not only the cases tests reach? I can generate one with /skill:create-formal-verification-skill." On yes, read and follow `../create-formal-verification-skill/SKILL.md`. On no, move on without pushing.

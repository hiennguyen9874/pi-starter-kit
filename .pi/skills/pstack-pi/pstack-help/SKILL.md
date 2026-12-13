---
name: pstack-help
description: Guides users through pstack setup, /skill:pstack-mode, and picking the skill, playbook, or principle for a task. Type /skill:pstack-help with a question.
disable-model-invocation: true
---


> **pstack on pi.** A pstack skill named here (in bold, in backticks, or as `/skill:<name>`) is the file `../<name>/SKILL.md`, beside this skill's folder. pstack skills are hidden from the skill catalog and you cannot type a slash command, so read that file and follow it.

# Pstack help

Answer the user's question about pstack, hand them a prompt they can send, and link the file the answer came from. For a help question, don't start the work. The user asked how, and a pstack run spends real tokens, so let them send the prompt.

A message that asks for work, such as "use pstack to fix this bug", is not a help question. Read [`pstack-mode`](../pstack-mode/SKILL.md) and do the work under it.

This file maps questions to the skills and guide pages that hold the answers. Those files own the details. Read the file you route to before you quote it, and trust it when it disagrees with this map. Skill links here are relative to this file, inside `.pi/skills/pstack-pi/`. Give the user the repo path. The guide pages were not copied into this repo, so their links point to the upstream copy on GitHub, which describes Cursor. Translate Cursor terms with the table under Get set up.

## Find out what they need

Infer the need from the message and the conversation. A named situation, such as "which skill reviews a PR?", goes straight to its section. If the need is still unclear, ask one multiple-choice question (`ask_user` when loaded) with these options, then answer only the section they pick:

- Get set up
- Start a task with `/skill:pstack-mode`
- Pick a skill for a situation
- Fix a run that went wrong
- Make pstack my own

Check the state that changes the answer, and mention it only when it does:

- Missing `pstack-*` files in `.pi/agents/` mean pstack's agent types are not installed, so every spawn falls back to `general-purpose`. `/skill:setup-pstack` restores them. With the files present, each type runs the model its `model:` line names.
- No `verify-*` skill or other app harness in the project means agents have no scripted way to drive the app. Mention `/skill:create-verification-skill` when the question is about proving a change works.
- No formal verification skill in the project means no property is checked past what tests reach. Mention `/skill:create-formal-verification-skill` when the question is about a race, an invariant, or another case tests rarely hit. When one exists and the code it covers changed after the commit it records as last in sync, mention `/skill:maintain-formal-verification-skill` if the question touches that code.

When the agent files are missing, or the user has never picked models, and it matters, ask whether the user wants to pick a model for each role and a reasoning budget now. It matters when the user is new, the question is about setup or cost, or the answer depends on which models run. Ask at most once per chat. If the need is also unclear, ask both questions together. Offer two choices:

- Now: give them `/skill:setup-pstack` to type, and answer their question too.
- Later: answer their question, and add one line saying every agent type keeps its default model until they run `/skill:setup-pstack`.

## Get set up

1. Switch to the pstack profile: `pi-profile pstack/pstack` from the repo root, or `/profile pstack/pstack` inside pi. It enables the skills in `.pi/skills/pstack-pi/`, the `pi-subagents-lite` package that spawns subagents, and `pi-ask-user`.
2. Run [`/skill:setup-pstack`](../setup-pstack/SKILL.md). It asks for a reasoning budget and writes a model and thinking level into each `pstack-*` agent file in `.pi/agents/`. The change applies to the next spawn. Then it offers once each to generate a verification skill and a formal verification skill for the project, unless the project already has one.
3. Start a real task with `/skill:pstack-mode`, a goal, and a check that can pass or fail.

Every pstack skill is hidden from the model's skill catalog, so nothing runs until the user types `/skill:<name>` or `/skill:pstack-mode` reads a skill by path. [Guide page 1](https://github.com/cursor/plugins/blob/main/pstack/docs/guide/01-setup.md) has the upstream details. Offer to word their first prompt with them, per [`references/prompting.md`](references/prompting.md).

If cost is the worry, say where the tokens go and how to spend fewer. pstack spends extra tokens on subagents and review panels. Rerun `/skill:setup-pstack` and pick a smaller budget or cheaper models. A type set to `inherit` runs on the chat's model. Arena and interrogate run one subagent per panel seat. Save `/skill:pstack-mode` for work that needs rigor.

pstack was built for Cursor. This copy is ported to pi, and the guide pages still use Cursor terms:

| Cursor term | In this repo |
|---|---|
| `/poteto-mode`, `/<skill>` | `/skill:pstack-mode`, `/skill:<skill>` |
| `poteto-agent`, `generalPurpose`, Task `model` | `pstack-agent`, `general-purpose`, the agent type's `model:` line |
| `~/.cursor/rules/pstack-models.mdc` | `model:` and `thinking:` lines in `.pi/agents/pstack-*.md` |
| Custom Mode | none: start each task with `/skill:pstack-mode` |
| cloud agents | local `git worktree`s passed as `worktree_path` |
| `/loop` | a background watcher process plus a time-based check |
| `cursor-team-kit` (`/deslop`, `control-ui`, `control-cli`) | not installed: a self-review of the diff, a browser driver, or the CLI through bash |
| Bugbot, Automations, Plan Mode, Agents Window | not available |

## Start a task with `/skill:pstack-mode`

`/skill:pstack-mode` matches the task to a playbook, copies the playbook's steps into the todo list, and runs the other skills as the steps need them. A good prompt states the goal and how to tell it's done. It doesn't list skills, because a hand-written sequence tends to drop or reorder steps the playbook would keep. Read [`references/prompting.md`](references/prompting.md) before you help word one. [Guide page 2](https://github.com/cursor/plugins/blob/main/pstack/docs/guide/02-poteto-mode.md) has examples.

`/skill:pstack-mode` attaches the skill to one message, and it fades as the chat moves on. pi has no Custom Modes, so start each new task with `/skill:pstack-mode`. Mid-chat, "new task" makes the mode match a fresh playbook. `/skill:pstack-mode` already uses `pstack-agent` for the subagents its playbook steps spawn. To get the same style from a subagent of your own, spawn it with `agent: "pstack-agent"` and put the absolute path of `pstack-mode/SKILL.md` in the brief.

## Pick a skill

The default answer is `/skill:pstack-mode`, which runs most of the others when its steps need them. Name a skill directly when the user wants more or less of something than the playbook gives. Read the skill before you recommend it, and give one example prompt.

| The user wants to | Skill |
|---|---|
| Do any non-trivial task with rigor | [`/skill:pstack-mode`](../pstack-mode/SKILL.md) |
| Check that the agent understood their goal and the problem before it starts | [`/skill:in-your-own-words`](../in-your-own-words/SKILL.md) |
| Get a prompt rewritten deeper, not bigger, before sending it: what a top professional would add, their raw material and methods, and an outside check. It returns the prompt and doesn't do the task | [`/skill:sharpen`](../sharpen/SKILL.md) |
| Learn the expert words for what they're building, including words borrowed from neighboring fields, with every cited source checked, and get their description rewritten with them | [`/skill:reframe`](../reframe/SKILL.md) |
| Know how code works now, or where new code should live | [`/skill:how`](../how/SKILL.md) |
| Know why code is shaped this way, or where a number came from | [`/skill:why`](../why/SKILL.md) |
| Understand a change or subsystem, explained plainly | [`/skill:teach`](../teach/SKILL.md) |
| Catch up on their own recent work on a topic | [`/skill:recall`](../recall/SKILL.md) |
| Catch up on what changed in this chat since their last message, in plain words and small visuals, with every item waiting on them listed and decidable from the reply alone | [`/skill:ketchup`](../ketchup/SKILL.md) |
| Catch up like `/skill:ketchup`, in a short subtitled video of slides, with the waiting calls as text under it | [`/skill:ketchup-video`](../ketchup-video/SKILL.md) |
| Know what a small diff could break outside itself | [`/skill:blast-radius`](../blast-radius/SKILL.md) |
| Settle types and module shape before code that crosses a function boundary | [`/skill:architect`](../architect/SKILL.md) |
| Get several attempts at one brief, merged into the best one | [`/skill:arena`](../arena/SKILL.md) |
| Run parallel checks over slices, or race workers, each in its own worktree | [`/skill:swarm`](../swarm/SKILL.md) |
| Have different models review a diff and try to break it | [`/skill:interrogate`](../interrogate/SKILL.md) |
| Fix a bug test-first when a cheap local test exists | [`/skill:tdd`](../tdd/SKILL.md) |
| Apply TypeScript rules to `.ts` or `.tsx` work | [`/skill:typescript-best-practices`](../typescript-best-practices/SKILL.md) |
| Strip comments before review, using a reviewer that didn't write them | [`/skill:no-comments`](../no-comments/SKILL.md) |
| Clean AI tells out of prose | [`/skill:unslop`](../unslop/SKILL.md) |
| Write docs, an RFC, a README, a PR description, or a commit message to a standard | [`/skill:technical-writing`](../technical-writing/SKILL.md) |
| Hear the last reply again in plain words | [`/skill:bro`](../bro/SKILL.md) |
| Give agents a scripted way to drive the app and prove behavior | [`/skill:create-verification-skill`](../create-verification-skill/SKILL.md) |
| Bring a verification skill and its feature map back in line with the app | [`/skill:maintain-verification-skill`](../maintain-verification-skill/SKILL.md) |
| Formally verify a race, invariant, or other property that tests rarely reach | [`/skill:create-formal-verification-skill`](../create-formal-verification-skill/SKILL.md) |
| Bring a formal verification back in line after the code it covers changed, and learn whether a failure is drift or a bug | [`/skill:maintain-formal-verification-skill`](../maintain-formal-verification-skill/SKILL.md) |
| Show a TLA+ model or a Lean 4 proof as Mermaid charts, with the shortest path to each rule break or unproven gap | [`/skill:statechart`](../statechart/SKILL.md) |
| Vet a performance number before reporting or acting on it | [`/skill:benchmark-checklist`](../benchmark-checklist/SKILL.md) |
| Run a large or cross-cutting change, or one to review after stepping away | [`/skill:figure-it-out`](../figure-it-out/SKILL.md) |
| Keep a decision log during a run, and review it afterward | [`/skill:show-me-your-work`](../show-me-your-work/SKILL.md) |
| Pick a model for each agent type and a reasoning budget | [`/skill:setup-pstack`](../setup-pstack/SKILL.md) |
| Turn their own working habits into a personal mode skill | [`/skill:automate-me`](../automate-me/SKILL.md) |
| Turn what a finished task taught into skill edits | [`/skill:reflect`](../reflect/SKILL.md) |
| Stop agents from repeating the same mistakes in this repo | [`/skill:correct`](../correct/SKILL.md) |
| Audit agent-facing prose, replace enforceable rules with code and checks, and prune the rest by blinded ablation | [`/skill:no-prose`](../no-prose/SKILL.md) |
| Find their way around pstack | `/skill:pstack-help` |

If a skill directory next to this one is missing from the table, read its frontmatter and route by its description. The `principle-*` directories are covered under principles below.

Close calls:

- `/skill:how` explains what the code does. `/skill:why` explains the reasons. `/skill:teach` runs one or both and explains the result plainly.
- `/skill:arena` gives every worker the same brief and merges the best parts. `/skill:swarm` splits work into slices or a race and returns one report.
- `/skill:interrogate` reviews the diff. `/skill:blast-radius` looks for breakage outside the diff and proves the one fact that makes the change safe.
- `/skill:recall` rebuilds context across recent chats. `/skill:ketchup` covers only this chat since the user's last message. Resuming one specific chat or branch is the Session pickup playbook.
- `/skill:figure-it-out` designs one rigorous run. The Autonomous run playbook drives one task to a finish condition.
- `/skill:correct` starts from recurring agent mistakes and encodes fixes. `/skill:no-prose` audits existing docs, rules, and skills top-down and deletes prose that fails blinded ablation.

Not in this port:

- `/deslop`, `control-cli`, and `control-ui` ship in Cursor's `cursor-team-kit` plugin, which pi does not have. pstack-mode replaces them with a self-review of the diff and driving the real surface directly.
- `make-bot-ui` and the Benny automation pack need Cursor Automations or Grok Bot, so they were left out.
- pstack has no `/orchestrate` skill.

## Playbooks and principles

Playbooks are step lists inside `/skill:pstack-mode`, not skills, so they have no slash command. Inside `/skill:pstack-mode`, describing the task picks one, and these phrases name one directly:

- "babysit this pr" or "check on pr 123" runs Babysit. It drives the PR to merge-ready and stops there. It doesn't merge unless the user asks to merge, land, or ship.
- "land the stack" runs Shipping.
- "take over this branch" runs Session pickup.
- "pause safely" runs Pause safely.
- "full autopilot on this queue" runs Autopilot-full. "autopilot, don't merge" runs Autopilot-stack.
- "run the eval playbook" runs Eval.

The Playbooks section of [`pstack-mode`](../pstack-mode/SKILL.md) lists every playbook. [Guide page 6](https://github.com/cursor/plugins/blob/main/pstack/docs/guide/06-verify-and-ship.md) covers opening, babysitting, and landing a PR.

pstack has no planning skill. For work that spans phases or stacked PRs, asking `/skill:pstack-mode` for a plan runs the [Multi-phase plan playbook](../pstack-mode/playbooks/multi-phase-plan.md), which writes the plan and doesn't implement it. For a design question, the Prototype playbook or `/skill:architect` settles it in code first.

Principles are one-rule skills that `/skill:pstack-mode` reads and cites in its replies. The user rarely invokes one. They steer with the names instead, as in "apply prove it works. show me the real output." Typing `/skill:principle-<name>` still loads one on demand. [Guide page 8](https://github.com/cursor/plugins/blob/main/pstack/docs/guide/08-principles.md) lists them.

## Fix a run that went wrong

| Symptom | Fix |
|---|---|
| The mode stopped applying after a few turns | pi attaches a skill to one message. Start each task with `/skill:pstack-mode`. |
| A question got treated as the next step of the last task | Say "new task", or say the turn doesn't need the mode. |
| A new model choice had no effect | Check `.pi/subagents-lite.json`, `~/.pi/agent/subagents-lite.json`, and the `/agents` menu for an override that beats the agent file, then run `/reload`. |
| Runs cost more than expected | See the cost paragraph under Get set up. |
| A skill didn't load on its own | Only `/skill:setup-pstack` loads from the user's words, and only when the pstack profile is active. The others load when the user types them or when `/skill:pstack-mode` runs them, and it doesn't run every skill. |
| Parallel agents overwrote each other | Give each agent its own `git worktree` and pass it as `worktree_path`. |
| An overnight run moved but finished nothing | The Autonomous run playbook needs a check that can pass or fail, not a duration. See [guide page 7](https://github.com/cursor/plugins/blob/main/pstack/docs/guide/07-overnight.md). |
| A subagent ignored pstack's rules or ran on the wrong model | It ran as `general-purpose`, the fallback for an unknown type. Check that `.pi/agents/pstack-*.md` exist and the type was spelled exactly. |
| The reply claims success from a green build | Ask for the real command, flow, stored value, or profile. That's the prove-it-works principle. |

For a run that drifts, [`references/prompting.md`](references/prompting.md) has one-line steers. [Guide page 10](https://github.com/cursor/plugins/blob/main/pstack/docs/guide/10-recipes-and-pitfalls.md) has more pitfalls and the recipes worth copying.

## Make pstack my own

- [`/skill:automate-me`](../automate-me/SKILL.md) drafts a personal mode skill from the user's own history, to use alongside `/skill:pstack-mode`.
- [`/skill:reflect`](../reflect/SKILL.md) after a session turns its lessons into skill edits the user approves.
- `/skill:pstack-mode write a skill for <workflow>` runs the authoring playbook. The eval playbook tests a skill change blind.
- Fix a misbehaving skill in its own PR, not inside the feature work where it went wrong.

[Guide page 9](https://github.com/cursor/plugins/blob/main/pstack/docs/guide/09-make-it-yours.md) covers each of these.

## Reply

Lead with the answer. Give at most one example prompt in a code block, adapted from [`references/recipes.md`](references/recipes.md) when one fits, then the link to that file. Keep it short unless the user asked for the whole map.

### Authoring or modifying a skill

**You own the skill's voice.**

1. Write it in pi's Agent Skills format: a folder whose name matches the frontmatter `name` (lowercase a-z, 0-9, single hyphens, at most 64 chars), a `SKILL.md` with a non-empty `description` of at most 1024 chars, and paths resolved relative to the skill's folder (pi's `docs/skills.md` has the full spec). For the prose, `.pi/skills/mattpocock/writing-for-agents/SKILL.md` applies when present.
2. Validate the skill: frontmatter has `name` and `description`, referenced files exist, cross-skill links resolve.
3. Test cases if structural. Skip if subjective.
4. Run **Opening a PR**.

When in doubt, delete. Keep only prose that changes a decision. Tell it to do the thing and skip the reason. Explain only when the rule is confusing without one. Match tone to scope. Point at structural sources (types, READMEs, config) per the **principle-encode-lessons-in-structure** principle skill. Delegate to other skills by path. Don't restate. A workflow you keep hitting but isn't captured → propose a new skill.

**Reply:** summary of the skill, key design decisions, validation notes.

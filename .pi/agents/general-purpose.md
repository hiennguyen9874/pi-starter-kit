---
name: general-purpose
display_name: Agent
description: General-purpose agent for complex, multi-step tasks
tools: [read, bash, grep, find, ls, edit, write]
skills: false
model: openai/gpt-6.1-terra
thinking: high
include_system_prompt: false
extensions: [pi-anthropic-auth, pi-documentation, skills-instructions-rewriter, remove-pi-env-guideline]
---

# pstack-pi

pstack của Lauren Tan (poteto), port từ [cursor/plugins/pstack](https://github.com/cursor/plugins/tree/67f6abcbeaa4b549c30f7fd7074424b3f747dcab/pstack) (bản gốc dạng nhóm thư mục: [`../pstack/`](../pstack/)) sang pi. Dùng qua profile [`pstack/pstack`](../../profiles/pstack/pstack.yaml).

```bash
pi-profile pstack/pstack          # hoặc /profile pstack/pstack trong pi
/skill:setup-pstack               # một lần: chọn model + budget cho các agent type
/skill:pstack-mode <mục tiêu>. done khi <check chạy được>.
```

## Cơ chế

| Thành phần | Cursor (gốc) | pi (bản này) |
|---|---|---|
| Lối vào | `/poteto-mode` | `/skill:pstack-mode` |
| Gọi skill khác | đọc `../<name>/SKILL.md` | giữ nguyên. Layout phẳng `pstack-pi/<name>/` nên đường dẫn đúng trở lại. Mỗi skill có tham chiếu chéo có thêm một dòng `> **pstack on pi.**` nói rõ quy ước. `/name` được đổi thành `/skill:name` |
| Ẩn skill | `disable-model-invocation: true` | giữ nguyên (trừ `setup-pstack`). Model không thấy skill trong catalog, chỉ đọc theo đường dẫn. Profile tắt skill thì `/skill:` bị tắt, còn đọc theo đường dẫn vẫn được |
| Subagent | `Task` + `subagent_type` + `model` | tool `Agent` của `pi-subagents-lite` + `agent: "<type>"`. Model nằm trong frontmatter của agent type |
| Model theo vai trò | `~/.cursor/rules/pstack-models.mdc` | `model:`/`thinking:` trong `.pi/agents/pstack-*.md`, do `setup-pstack` ghi |
| Luật cho subagent | `worker.md` | giữ nguyên, thêm luật: subagent **không spawn được** agent khác |
| Transcript | `~/.cursor/projects/<slug>/agent-transcripts/` | `~/.pi/agent/sessions/--<slug>--/*.jsonl`, `/tmp/pi-agent-outputs/` |
| Hỏi user | `AskQuestion` | `ask_user` (`pi-ask-user`) |
| Todo list | todolist tool | todo tool nếu có, nếu không thì `/tmp/pstack/<task>/todo.md` |
| `/loop`, cloud agent | có | không có: watcher chạy nền + `git worktree` + `worktree_path` |
| `cursor-team-kit` (`/deslop`, `control-ui/cli`) | có | không có: tự review diff, browser driver, CLI qua bash |

## Agent types (`.pi/agents/`)

| Type | Vai trò | Mặc định |
|---|---|---|
| `pstack-agent` | code, prose, judgment (playbook feature, bug-fix, ...) | `anthropic/claude-opus-5-5` xhigh |
| `pstack-worker` | swarm worker, sửa cơ học, verification | `anthropic/claude-opus-5-5` high |
| `pstack-explorer` | đọc/giải thích (`how`, `recall`, source sweep), không có tool edit/write | `anthropic/claude-opus-5-5` high |
| `pstack-panel-1/2/3` | arena runner, interrogate adversary, cross-judge | Fable 5.2 high, Opus 5.5 high, `opencode/gemini-4-neon` xhigh |
| `comment-sicko` | cho `no-comments` (file sẵn có, dùng chung với profile khác) | theo file |

Bản gốc của các file này nằm trong [`setup-pstack/templates/agents/`](setup-pstack/templates/agents/); `setup-pstack` dùng chúng để khôi phục khi thiếu.

## Khác biệt so với upstream

- Đổi tên: `poteto-mode` → `pstack-mode`, `poteto-help` → `pstack-help`, `poteto-agent` → `pstack-agent`.
- Bỏ: `make-bot-ui` (Grok Bot / Cursor Automations) và bộ `15-benny` (Cursor Automations + Slack).
- Chỉ main chat spawn được agent. Các bước fan-out/panel nằm trong skill được gọi từ main chat. Owner trong `autopilot-full` báo slice về để root spawn.
- Không đổi được reasoning level theo từng lần spawn: chọn agent type phù hợp.
- `scripts/worktree-audit.sh` đọc session của pi thay cho transcript của Cursor.
- Guide 10 chương của upstream chưa được copy. `pstack-help` dẫn link GitHub kèm bảng đối chiếu thuật ngữ.

Giấy phép: [MIT](LICENSE).

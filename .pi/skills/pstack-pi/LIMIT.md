# Giới hạn của phiên bản pstack-pi

## 1. Khác biệt về cấu trúc


|           | pstack (Cursor)                                            | pstack-pi                                                          |
| --------- | ---------------------------------------------------------- | ------------------------------------------------------------------ |
| Số skill  | 63                                                         | 59 (bỏ `make-bot-ui` và 3 skill Benny)                             |
| Thư mục   | Chia 15 nhóm (`01-…/poteto-mode`)                          | Phẳng (`pstack-pi/<name>/`)                                        |
| Tên       | `poteto-mode`, `poteto-help`, `poteto-agent`               | `pstack-mode`, `pstack-help`, `pstack-agent`                       |
| Lối vào   | `/poteto-mode`                                             | `/skill:pstack-mode`                                               |
| Tài liệu  | `README.md`, `GUIDE.md` (dạng Cursor), `_upstream/agents/` | `README.md` mới có bảng đối chiếu; agent chuyển sang `.pi/agents/` |
| Bật skill | Plugin Cursor                                              | Profile `pstack/pstack`                                            |




## 2. Khác biệt về cơ chế


| Cơ chế                                  | Cursor                                                              | pi                                                                                                                                                                                          |
| --------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Skill gọi skill**                     | Đọc `../<name>/SKILL.md`. Bản regroup làm gãy 41 link.              | Layout phẳng nên đường dẫn đúng trở lại. 24 skill có thêm dòng `> pstack on pi` giải thích quy ước. `/name` đổi thành `/skill:name`. 33 tên principle viết thiếu được sửa thành tên đầy đủ. |
| **Ẩn skill**                            | `disable-model-invocation: true`                                    | Giữ nguyên.                                                                                                                                                                                 |
| **Spawn subagent**                      | Tool `Task` với `subagent_type`, `model`, `readonly`, `environment` | Tool `Agent` của `pi-subagents-lite`, chỉ có `prompt`, `description`, `agent`, `run_in_background`, `worktree_path`.                                                                        |
| **Model theo vai trò**                  | `~/.cursor/rules/pstack-models.mdc` (luôn được chèn vào context)    | Dòng `model:`/`thinking:` trong `.pi/agents/pstack-*.md`.                                                                                                                                   |
| **Loại subagent**                       | `poteto-agent`, `generalPurpose`, `comment-sicko`                   | `pstack-agent`, `pstack-worker`, `pstack-explorer`, `pstack-panel-1/2/3`, `comment-sicko`.                                                                                                  |
| `setup-pstack`                          | Ghi file rule `.mdc`, slug dạng `claude-opus-5-5-xhigh-fast`        | Viết lại hoàn toàn: chạy `pi --list-models` rồi sửa frontmatter của agent; slug dạng `provider/model` cộng `thinking`.                                                                      |
| **Luật cho subagent (**`worker.md`**)** | Subagent được spawn tiếp                                            | Thêm luật: subagent không spawn được, báo lại qua `MessageAgent`.                                                                                                                           |
| **Transcript**                          | `~/.cursor/projects/<slug>/agent-transcripts/`                      | `~/.pi/agent/sessions/--<slug>--/*.jsonl` và `/tmp/pi-agent-outputs/`. `worktree-audit.sh` đã sửa theo.                                                                                     |
| **Hỏi người dùng**                      | `AskQuestion`                                                       | `ask_user` (`pi-ask-user`); không có thì hỏi trong chat.                                                                                                                                    |
| **Todo list**                           | Todo tool có sẵn của Cursor                                         | Todo tool nếu có, nếu không thì file `/tmp/pstack/<task>/todo.md`.                                                                                                                          |
| **Chỗ lưu skill**                       | `.cursor/skills`, `~/.cursor/skills`                                | `.pi/skills`, `~/.pi/agent/skills`. Liên quan `automate-me`, `reflect`, `create-verification-skill`, `maintain-verification-skill`, `no-prose`.                                             |


Mức độ sửa theo skill:

- **Viết lại nhiều:** `pstack-help`, `setup-pstack`, `pstack-mode`.
- **Sửa vừa:** `automate-me`, `figure-it-out`, `arena`, `swarm`, `recall`, `show-me-your-work`, `no-comments`, các skill verification, cùng 15 playbook.
- **Không đổi gì:** 24 principle, `tdd`, `unslop`, `why`, `bro`, `benchmark-checklist`.



## 3. Phần pi không hỗ trợ



### Bị bỏ hẳn


| Tính năng                                                                    | Lý do                                                                                     |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `make-bot-ui`                                                                | Cần webhook routine của Grok Bot, `update_state`, `SendToUser`.                           |
| Bộ Benny (`setup-benny`, `triage-issue-reports`, `reproduce-and-fix-issues`) | Cần Cursor Automations và Slack.                                                          |
| Guide 10 chương (`docs/guide/`)                                              | Chưa copy. `pstack-help` dẫn link GitHub (viết theo Cursor) kèm bảng đối chiếu thuật ngữ. |




### Có cách thay thế nhưng yếu hơn bản gốc


| Tính năng Cursor                                            | Bản pi                                                                                                                                     | Mất gì                                                                                                                                                                           |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Subagent spawn lồng nhau**                                | Chỉ main chat spawn được                                                                                                                   | Owner trong `autopilot-full` và `feature` không tự fan-out mà phải báo slice về cho root. `teach → how` hay `no-comments` chạy trong subagent thì phải làm tuần tự hoặc báo lại. |
| **Chọn model và reasoning theo từng lần spawn**             | Cố định theo agent type                                                                                                                    | Không nâng hay hạ reasoning cho từng việc được, chỉ đổi sang type khác.                                                                                                          |
| **Cloud agent** (`environment: cloud`, `cloud_base_branch`) | `git worktree` trên máy local                                                                                                              | Không có máy riêng cho mỗi worker; chung tài nguyên và port.                                                                                                                     |
| `readonly: true`                                            | `pstack-explorer` không có tool edit/write                                                                                                 | Vẫn có `bash`, nên chỉ đọc là quy ước, không được ép.                                                                                                                            |
| `/loop` (lặp và đánh thức theo lịch)                        | Watcher chạy nền (`bash()` handle, subagent chạy nền) cộng `sleep`                                                                         | Không có lịch chạy thật. Nếu session đóng thì vòng lặp dừng.                                                                                                                     |
| **Custom Mode** (pstack-mode luôn bật)                      | Gõ `/skill:pstack-mode` mỗi task                                                                                                           | Skill chỉ gắn vào một message, phai dần theo hội thoại.                                                                                                                          |
| `cursor-team-kit`                                           | `/deslop` thành tự review diff; `control-ui`/`control-cli` thành skill `verify-*`, Playwright, chrome-devtools MCP, hoặc chạy CLI qua bash | Không có công cụ chuyên dụng.                                                                                                                                                    |
| **Cross-judge khác vendor**                                 | Đọc `model:` của panel seat để so vendor                                                                                                   | Phải tự đọc file. Override trong `subagents-lite.json` hoặc menu `/agents` có thể làm thông tin trong file sai.                                                                  |
| **Resume subagent**                                         | `MessageAgent`                                                                                                                             | Chỉ được khi session của subagent còn sống.                                                                                                                                      |




### Còn nhắc trong nội dung nhưng pi không có

- **Bugbot:** playbook `babysit` và `bugbot-triage.md` vẫn dùng được với bot review bất kỳ trên GitHub, nhưng pi không có tích hợp Bugbot.
- **Plan Mode và Agents Window:** không có. Lập kế hoạch dùng playbook Multi-phase plan.
- **Chọn model "auto":** thay bằng `inherit` (xóa dòng `model:` thì agent chạy trên model của chat chính).



## 4. Rủi ro và giới hạn đã biết

- **Chưa chạy thử thật:** mới kiểm tra tĩnh (link, frontmatter, đồng bộ profile), chưa spawn subagent nào trong một phiên pi.
- **Gọi nhầm tên type:** type sai tên sẽ âm thầm chạy bằng `general-purpose` và bỏ qua luật pstack.
- **Agent** `pstack-`* **hiện ở mọi profile** có bật subagents-lite. Không ẩn được, vì agent `hidden` sẽ bị chuyển sang `general-purpose`.
- `permission-gate` **trong base** có thể chặn các lần chạy không người giám sát (`autonomous-run`, `autopilot`).
- **Model mặc định** cần auth `anthropic` (Opus 5.5, Fable 5.2) và `opencode` (Gemini).


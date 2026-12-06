## 1. pstack là gì?

pstack là plugin skill cá nhân của Lauren Tan (poteto). Cô từng làm ở Meta và Netflix, nằm trong React core team (React Compiler), và hiện xây Grok Bot ở Cursor/xAI. Theo lời cô, pstack giúp cô đưa **khoảng 2.000 đến 2.500 PR mỗi tháng** lên production mà không hạ chất lượng code.

Câu mở đầu README nói rõ triết lý:

> "if you want to go fast, go deep first." Mục tiêu không phải tối đa hoá số dòng code, mà là *viết ít hơn nhưng chất lượng cao hơn*.
> 

Nhìn qua thì pstack giống một "kho 59 skill". Thực ra nó là **một phương pháp làm việc được đóng gói**, gồm ba tầng:

| Tầng | Thành phần | Vai trò |
| --- | --- | --- |
| **Điều phối** | `/poteto-mode` + 22 playbook | Đọc task, chọn quy trình, gọi các skill khác khi cần |
| **Công cụ** | ~34 skill chức năng (`how`, `why`, `architect`, `arena`, `swarm`, `interrogate`, verification…) | Mỗi skill làm một việc hẹp và sâu |
| **Phán đoán** | 24 skill `principle-*` | Nguyên tắc để agent tra cứu trước khi ra quyết định |

Thêm vào đó có 2 subagent (`poteto-agent`, `comment-sicko`), automation `benny` (triage và repro bug báo trên Slack) và một bộ guide 10 chương.

Cài đặt:

```bash
# Cursor
/add-plugin pstack
# Claude Code
/plugin marketplace add cursor/plugins
/plugin install pstack@cursor-plugins   # lệnh sẽ có prefix: /pstack:poteto-mode
```

Bắt đầu chỉ cần hai bước: `/setup-pstack` để chọn model và reasoning budget, sau đó dùng `/poteto-mode` cho mọi việc cần sự chặt chẽ.

---

## 2. Cách hoạt động: một entry point, nạp theo nhu cầu

### 2.1 `/poteto-mode` là bộ định tuyến

Đây là điểm thiết kế mà cộng đồng hay khen nhất. @cu30rry_ nhận xét: *"/poteto-mode là một routing duy nhất, chỉ nạp thứ cần thiết khi cần"*. Khi bạn gõ:

```
/poteto-mode the export writes duplicate rows when a retry lands mid-run. repro first, then fix and verify.
```

agent sẽ:

1. **Khớp task với một playbook.** Ở ví dụ trên là *Bug fix*. Nó mở file `playbooks/bug-fix.md` và **chép nguyên văn các bước vào todo list**.
2. **Gọi các skill khác khi từng bước cần**, ví dụ `why` để tra lịch sử regression, `architect` nếu bản fix đi qua ranh giới hàm, `tdd` nếu có đường test rẻ.
3. **Viết câu trả lời đã qua `unslop`**: câu ngắn, khẳng định, mỗi claim đi kèm bằng chứng hoặc nhãn (*measured / inferred / guess*).

Bạn không cần biết tên playbook. Chỉ cần nói **mục tiêu và cách kiểm tra là xong** ("repro first", "verify it really works"). Không có playbook nào khớp thì `/poteto-mode` chuyển sang `figure-it-out` để thiết kế quy trình mới. Nếu không chắc nên dùng skill nào, `/poteto-help` trả lời câu hỏi về pstack và soạn prompt theo use case (từ v0.15.51 nó còn hướng dẫn cách dùng `/no-prose` và `/reframe`).

@cu30rry_ tóm lại rằng pstack chỉ có hai nguyên tắc thiết kế cần nhớ: (1) định nghĩa quy trình cho công việc chất lượng cao, (2) **Guard the Context Window**. Playbook và principle là thứ agent tự tra, người dùng chủ yếu chỉ nói chuyện với `/poteto-mode`.

Có một chi tiết kỹ thuật đáng chú ý: **58/59 skill đặt `disable-model-invocation: true`**. Model không tự gọi chúng được, chỉ có slash command hoặc `/poteto-mode` (đọc file `../<name>/SKILL.md` theo đường dẫn) mới kích hoạt. Nhờ vậy danh mục skill không làm bẩn context, và toàn bộ hệ thống chỉ "thức dậy" qua một cửa duy nhất.

### 2.2 Bên trong `poteto-mode/SKILL.md`

File chính dài khoảng 110 dòng và gồm các phần sau.

**Non-negotiables**, tức các trigger bắt buộc:

- Tin nhắn đầu tiên: nhắc lại mục tiêu của user và *thay đổi nhỏ nhất* đáp ứng mục tiêu đó.
- Một lựa chọn có thể giải quyết bằng cách chạy thử thì làm **prototype** chứ không hỏi user.
- Code: đặt tên *data shape* trước. Đi qua ranh giới hàm thì dùng `architect`. Cần fan-out thì `swarm`. So kè phương án thì `arena`. Thiết kế còn tranh cãi thì `interrogate`.
- Văn xuôi thì `unslop`. Docs, PR, commit thì `technical-writing`.
- Con số đo được thì `benchmark-checklist`.
- Việc dài hoặc không có người giám sát thì `show-me-your-work`.

**Principles index**: một dòng cho mỗi principle kèm điều kiện áp dụng. Agent phải **đọc leaf skill đầy đủ** trước khi viện dẫn một principle, và phải nêu tên principle nào đã định hình quyết định nào.

**Autonomy**:

- *Just do it*: việc có thể đảo ngược (kể cả nhắn Slack, cập nhật ticket) thì cứ làm.
- *Luôn dừng lại hỏi* với: force-push lên nhánh chung, deploy, xoá dữ liệu, nhắn khách hàng.
- *Session override*: các câu "going to bed", "don't stop" bảo agent cứ chạy tiếp.
- *"No is an acceptable answer"*: ưu tiên thẳng thắn hơn chiều lòng user.

**Subagents**: mọi subagent dùng `poteto-agent`, chạy nền, nhận con trỏ file thay vì context được inline, và có model rõ ràng cho từng vai trò. Mặc định là Opus cho code/prose/judgment và một panel đa hãng (Fable / Opus / Gemini) cho review và thiết kế. Mỗi lượt fix hay retry dùng **subagent mới** kèm brief gốc.

**Playbooks**: danh sách 22 playbook. Task không khớp playbook nào thì chuyển sang `figure-it-out`.

### 2.3 `worker.md`: truyền "luật" xuống subagent

Vì skill chỉ nạp qua slash command, subagent sẽ không biết luật của operator. pstack giải quyết bằng cách bắt **dòng đầu tiên** của mọi kickoff phải là `Read <path>/worker.md before anything else.` File này ngắn và rất "sắc":

- Tiêu chuẩn ghi trong kickoff là *toàn bộ* tiêu chuẩn. Không tự thêm gate hay vòng review.
- Không được hỏi người dùng. Chọn phương án có thể đảo ngược, rồi nói đã chọn gì và vì sao.
- PR luôn ở trạng thái ready (không draft), tiêu đề `type(scope): subject`, body ≤ 40 dòng với các mục `Why / What changed / Scope / Tradeoffs / Blast Radius / Verification`.

`poteto-agent` cũng phải đọc toàn bộ `poteto-mode/SKILL.md` trước khi làm. README cảnh báo rằng nếu thay bằng `generalPurpose` thì agent sẽ "drift".

### 2.4 Playbook: quy trình có thể chép vào todo list

Playbook không phải skill. Chúng là file tham chiếu bên trong `poteto-mode/playbooks/` và được **nạp có điều kiện** để tiết kiệm token.

| Nhóm | Playbook |
| --- | --- |
| Hiểu & điều tra | investigation, runtime-forensics, trace-forensics |
| Sửa & cải thiện | bug-fix, perf-issue, hillclimb, refactoring, visual-parity |
| Xây | feature, prototype, multi-phase-plan |
| Skill/prompt | authoring-a-skill, eval |
| Giao hàng | opening-a-pr, babysit, shipping |
| Tự động dài hạn | autonomous-run, autopilot-full, autopilot-stack |
| Vận hành phiên | session-pickup, pause-safely, worktree-cleanup |

Ví dụ playbook **Bug fix** (rút gọn):

1. Tự tái hiện lỗi trên đúng bề mặt (UI/CLI) bằng control skill. Chỉ hỏi user khi có lý do cụ thể.
2. *Binary-search* nguyên nhân: liệt kê giả thuyết, loại trừ bằng runtime evidence, thêm instrumentation thay vì đoán.
3. Lên kế hoạch fix (dùng `architect` nếu cần), giao cho subagent.
4. Verify trên cùng bề mặt. "Inconclusive" không được tính là pass. Unit test chỉ chứng minh hành vi của nhánh code, không chứng minh lỗi đã hết.
5. Commit repro thất bại *trước* commit fix.
6. Chạy **Opening a PR**.

Nguyên tắc xuyên suốt: *"Every shipped line traces to runtime evidence"*. Code thêm vào kiểu "belt-and-suspenders" vì "biết đâu giúp được" chỉ là giả thuyết, không được ship.

Playbook **Feature** bắt agent viết một *throughput checkpoint* gồm 4 mục: bước chặn, luồng việc độc lập, shared mutable state, cách chia nhỏ an toàn nhất. Sau đó giao code cho subagent, hoặc cho `arena` nếu có nhiều cách triển khai hợp lệ.

---

## 3. Nền móng: Verification

Part 1 của poteto có tựa đề *"Verification is all you need"*. Cô coi verification skill là **hạ tầng then chốt** chứ không chỉ là một skill. Một khi agent tự kiểm chứng được công việc của mình, nó có thể tự khép vòng lặp và bạn không còn là nút cổ chai.

### 3.1 `/create-verification-skill`

Đây là một meta-skill: nó sinh ra skill riêng cho từng dự án tại `.cursor/skills/verify-<app>/`. Cách làm:

- **Phỏng vấn repo, không phỏng vấn user**: bề mặt người dùng chạm vào là gì, chạy local bằng gì, điều khiển bằng gì (CDP/Playwright cho web và Electron, tmux/PTY cho CLI, HTTP cho service), thu bằng chứng gì, có chạy song song được không.
- Theo nguyên tắc **Build the Lever**, kết quả là một **CLI nhỏ** chứ không chỉ là markdown:

```bash
node .cursor/skills/verify-atlas/control-atlas.mjs doctor
node .cursor/skills/verify-atlas/control-atlas.mjs new-session
node .cursor/skills/verify-atlas/control-atlas.mjs send "list open tasks"
node .cursor/skills/verify-atlas/control-atlas.mjs snapshot      # a11y tree
node .cursor/skills/verify-atlas/control-atlas.mjs screenshot /tmp/proof.png
node .cursor/skills/verify-atlas/control-atlas.mjs feature-flag rooms_v2 on
```

Một CLI thân thiện với agent cần có: API dễ ghép nối (theo tinh thần *deep modules* của Ousterhout), `--dry-run` cho thao tác phá huỷ, subcommand để lộ dần tính năng, thông báo lỗi chỉ rõ nên làm gì tiếp, `--help` đầy đủ, output dạng JSON.

### 3.2 Feature Map: "bộ nhớ được vật chất hoá"

Thư mục `references/features/` có một README làm bản đồ, mỗi tính năng ghi: sub-features, cách vào từ góc nhìn người dùng, lệnh CLI để điều khiển, và các *gotchas*. Poteto gọi đây là **materialized memory**: codebase là dạng bộ nhớ tối thượng, còn feature map là bản nén của nó để tiết kiệm token, và vì nằm trong repo nên cả team cùng hưởng.

`/maintain-verification-skill` nên chạy **mỗi ngày**. Nó cho các reader song song đọc source theo từng feature, dùng một phiên live để lái thử mọi feature, và tạo tối đa một PR sửa những chỗ đã được chứng minh là lệch.

### 3.3 Formal verification

Với những thứ test khó chạm tới (race, retry, state machine, parser), pstack có:

- `/create-formal-verification-skill`: chọn một thuộc tính đáng giá nhất, kiểm chứng bằng công cụ phù hợp (TLA+, model checker…), **chứng minh check này bắt được một bug thật**, rồi sinh skill để chạy lại.
- `/maintain-formal-verification-skill`: đồng bộ model với code sau mỗi lần thay đổi và phân biệt *drift của model* với *bug của code*.
- `/statechart`: kiểm một mô hình TLA+ rồi vẽ Mermaid statechart cho người sở hữu hành vi đó xem, kèm đường đi ngắn nhất tới từng trạng thái vi phạm. Ban đầu nó được làm để giải thích cho người không chuyên. @cu30rry_ gợi ý một thói quen đơn giản: chạy `/statechart` sau mỗi lượt `/poteto-mode` là đã có được phần lớn lợi ích của formal verification mà không phải học sâu.
  - **Lean 4 (v0.15.49)**: `statechart FILE.lean THEOREM` xuất `lemmas.mmd` (đồ thị phụ thuộc bổ đề), `proof.mmd` (cây chứng minh), `report.md` (audit) và `facts.json`. Exit code `0` là chứng minh đã đóng; `1` là còn `sorry`, bước fail, goal chưa đóng, native code hoặc tiên đề tự đặt; `2` là sai tham số/`--view` hoặc phiên bản Lean không hỗ trợ (chỉ Lean v4.34.1).
  - `--view` gắn nhãn tiếng Anh dễ đọc và ẩn bổ đề không có vấn đề, nhưng **không ẩn được** `sorry`, bước fail, tiên đề tự đặt, native computation hay bổ đề phụ thuộc chúng (cố ẩn thì exit 2). `--tactics` đưa dòng tactic gốc trở lại cây. Sơ đồ chỉ để giải thích, không thay thế việc build hay kiểm tiên đề.
  - TLC chậm và cần Java. Có thể thay TLC bằng `rtlc` và TLA+ bằng `tla-ts` để chạy nhanh hơn và không phụ thuộc môi trường.

### 3.4 Chọn tech stack theo khả năng kiểm chứng

Poteto nói thẳng: *"Tôi nghiêm túc khuyên tự xây công cụ debug, thậm chí đổi tech stack"* để agent kiểm chứng được. Stack càng khó debug và điều khiển thì agent càng kém hiệu quả. @chenchengpro tóm lại thành bốn tiêu chí: **nhẹ, nhanh, debug được, điều khiển được**. @cu30rry_ áp dụng vào một dự án Solid 2.0 với StyleX, Storybook + axe-core, Vitest Browser Mode, fast-check, tla-ts.

---

## 4. Hiểu trước khi sửa

Part 2 mô tả hai kiểu thất bại phổ biến: agent **không hiểu ý định** (do yêu cầu thiếu đặc tả), và agent **thiếu ngữ cảnh** để làm đúng. Nhóm skill "hiểu" sinh ra để xử lý hai vấn đề này.

| Skill | Cơ chế |
| --- | --- |
| `/in-your-own-words` | Agent nhắc lại mục tiêu và vấn đề bằng lời của nó. Đây là "indirect prompt": bắt được hiểu lầm sớm và không áp giả thuyết của bạn lên agent |
| `/how` | Lần theo cơ chế runtime. Nếu subsystem trải nhiều thư mục thì spawn explorer song song trên model nhanh |
| `/why` | Tìm *lý do* từ hồ sơ: git log, PR review, Linear, Notion, Slack, Datadog, Sentry. Có trích dẫn, đánh dấu suy luận, nói rõ chỗ hồ sơ không trả lời được |
| `/teach` | Chạy `how` + `why` rồi dệt thành một lời giải thích dễ hiểu, dựng dần từng sơ đồ |
| `/recall` | Dựng lại ngữ cảnh từ lịch sử chat ("transcript là mỏ vàng") |
| `/ketchup`, `/ketchup-video`, `/bro` | Tóm tắt những gì đã xảy ra và các quyết định đang chờ bạn, bằng lời thường hoặc video slide |
| `/sharpen`, `/reframe` | Làm prompt *sâu hơn chứ không to hơn*, hoặc học thuật ngữ chuyên gia để mô tả đúng thứ mình đang xây |

Một luồng hay dùng (@fiapp_pro, @TheCoderBtw): yêu cầu còn mơ hồ thì `/reframe` để phân tích có hệ thống và học thuật ngữ chuyên gia, sau đó `/sharpen` để chuyển thành ngôn ngữ chuyên môn rồi mới triển khai. Yêu cầu đã rõ thì `/sharpen` thẳng. @bao3 xếp `/reframe`, `/unslop`, `/interrogate` vào nhóm ba skill nên lấy về dùng đầu tiên.

Theo poteto, phần research mà `/teach` làm ra không chỉ có ích cho người. Việc phải giải thích buộc agent đọc code thật thay vì phát biểu tự tin mà không có dữ liệu.

---

## 5. "Tôi không tin vào planning": lập kế hoạch bằng code

README có hẳn một mục *"why are there no planning skills"*. Lập luận của poteto: plan mode thường **đặc tả quá kỹ chi tiết triển khai nhưng thiếu mọi thứ khác**, và một plan dài chỉ tạo *ảo giác tiến độ*. Cô vẫn lên kế hoạch, nhưng bằng code:

- **Readme/tutorial-driven development**: viết tutorial sử dụng trước rồi làm ngược về kiến trúc, với sự hỗ trợ của `/technical-writing` (Diátaxis: tutorial / how-to / reference / explanation).
- **Prototype playbook**: dựng 2–3 biến thể sau một switcher, dùng `/control-app` để chụp ảnh và đo thời gian/layout, rồi chọn dựa trên bằng chứng thực nghiệm.
- **`/architect`**: phác thảo type, signature, module từ góc nhìn call site. Có thể chạy nhiều runner thuộc các họ model khác nhau, cross-judge theo rubric, rồi mới điền implementation. Nếu cần `any`, cast ép kiểu, hay cùng một workaround lặp lại ở nhiều nơi, đó là **bằng chứng kiến trúc sai**, và agent bỏ đi làm lại.
- **Multi-phase plan** chỉ dùng *sau khi* đã có thiết kế, như một kế hoạch thực thi chiến thuật. Mỗi mục gắn với verification, có script kiểm cấu trúc, và mỗi PR nhỏ, độc lập.

Khi cần tự làm công cụ, dùng `/poteto-mode Build the lever <yêu cầu>` (principle `build-the-lever`): làm thủ công lần đầu rồi mới viết công cụ, chạy lại một lần để xác nhận cho ra cùng kết quả, và chỉ viết script nhỏ nhất đủ dùng, không dựng framework.

Poteto **phản đối review đối kháng trên plan trừu tượng**: agent sẽ "ảo giác rủi ro" và dựng phòng thủ cho những edge case không bao giờ xảy ra. Đối kháng chỉ có giá trị khi chạy trên code thật, và đó là lý do tồn tại của `/interrogate`.

---

## 6. Song song hoá có kiểm soát: arena, swarm, interrogate

README dùng cụm *"fearless parallelism"*: khi tin được một agent làm sâu và có kiểm chứng, bạn mới song song hoá được với sự tự tin.

- **`/arena`** gồm các pha Frame, Fan out, Cross-judge, Pick, Graft, Verify. Mọi ứng viên nhận cùng prompt (prompt là hợp đồng). Rubric 3–6 tiêu chí *chỉ* người chấm thấy. Mỗi ứng viên có worktree riêng. Chọn một bản làm nền rồi **ghép phần tốt nhất của các bản thua** vào.
- **`/swarm`**: N worker chạy trên các lát cắt khác nhau (theo package, theo race, theo kịch bản fuzz) rồi gộp thành một báo cáo. Kết hợp với verification skill để xác nhận cải thiện perf với cỡ mẫu đủ lớn. Có ba chế độ:
  - **Partition**: chia task thành các phần không chồng nhau, mỗi worker chỉ lo phần của mình.
  - **Race**: nhiều worker cùng một brief chạy độc lập, chọn bản tốt nhất (best-of-n thật sự).
  - **Mix**: phần chia được thì partition, phần đáng chạy nhiều bản thì race, cuối cùng gộp lại. Hợp với task có rủi ro không đều.
  Swarm còn dùng được cho fuzzing, monkey test và exploratory test, mỗi agent nhỏ giữ một góc nhìn.
- **`/interrogate`**: các adversary thuộc nhiều hãng model cố phá thay đổi của bạn. **Chỉ những finding được một lần chạy chứng minh mới được giữ** (test fail, script repro, output sai). Sau đó các lệnh được chạy lại để xác minh, finding cùng root cause được gộp, finding không chạy lại được bị bỏ. Style, naming và rủi ro giả định đều bị loại. Skill này chỉ báo cáo, không tự sửa. Đây cũng là câu trả lời cho câu hỏi hay gặp "review bằng agent làm sao tránh vòng lặp vô tận" (@letstri): chỉ sửa những gì chứng minh được bằng lệnh chạy, không sửa theo ý kiến.
- **`/blast-radius`**: tìm những gì một thay đổi nhỏ có thể làm hỏng ngoài phạm vi diff, và chứng minh "điều duy nhất khiến nó an toàn" bằng cách chạy code.

Chọn nhanh (@cu30rry_, @ChatGptAstra):

| Muốn | Dùng |
| --- | --- |
| So sánh phương án thiết kế (không có đáp án duy nhất) | `/arena` (chạy với Opus + Gemini; ba hướng: phá bỏ tiền đề, dựa trên bằng chứng, dựa trên bằng chứng và nhắm điểm tối đa) |
| Xử lý khối lượng lớn hoặc chọn best-of-n thật | `/swarm` |
| Tìm lỗ hổng trước khi commit | `/interrogate` |

Về hạ tầng, poteto khuyên dùng **Cloud Agents thay vì worktree** khi cần chạy nhiều: worktree tốn đĩa và tài nguyên máy, còn cloud agent có máy riêng, có snapshot, quay được video và chụp ảnh.

---

## 7. 24 principles: lớp phán đoán

Principles là các skill rất ngắn (10–20 dòng), mỗi cái mở đầu bằng *"Apply when…"*. Chúng có hai tác dụng: agent tra trước khi quyết định, và **bạn dùng tên của chúng để lái agent giữa chừng** (guide chương 8). Ví dụ: "laziness protocol" khi agent thêm abstraction thừa, "attack the premise" khi hai lần fix liên tiếp cùng fail.

| Nhóm | Principle (rút gọn) |
| --- | --- |
| **Core** | Laziness Protocol (ưu tiên xoá, diff nhỏ nhất) · Foundational Thinking (chọn data structure trước) · Redesign from First Principles · Attack the Premise · Subtract Before You Add · Minimize Reader Load · Outcome-Oriented Execution · Experience First · Exhaust the Design Space · Build the Lever |
| **Architecture** | Model the Domain (state machine/registry thay cho if rải rác) · Boundary Discipline · Type System Discipline · Make Operations Idempotent · Migrate Callers Then Delete Legacy APIs · Separate Before Serializing Shared State |
| **Verification** | Prove It Works · Fix Root Causes · Sequence Verifiable Units · Test Behavior, Not Implementation · Explain the Number |
| **Delegation** | Guard the Context Window · Never Block on the Human |
| **Meta** | Encode Lessons in Structure |

---

## 8. Biến sửa lỗi lặp lại thành cấu trúc: `/correct`

Đây có lẽ là ý tưởng mang lại giá trị lâu dài nhất. `/correct` giả định *mọi contributor là một agent chỉ thấy các file nó mở, chép ví dụ gần nhất, và đi đường ngắn nhất miễn là compile được*. Từ đó nó thiết kế repo sao cho một thay đổi trông đúng từ một file thì cũng đúng với toàn repo.

Thứ tự ưu tiên:

1. **Kiến trúc** loại bỏ hẳn lỗi: mỗi state có một owner, mỗi việc chỉ có một cách làm, cách import sai thì fail, xoá cách cũ để agent không chép.
2. **Type** khiến trạng thái sai không viết ra được. Không làm được thì dùng **lint hoặc CI check có thông báo lỗi chỉ rõ cách sửa**.
3. **Test hành vi**.
4. **Docs hoặc rule cho agent** để *cuối cùng*, chỉ dành cho những việc cần phán đoán, vì "agent bỏ qua thì cũng không có gì fail".

Khi `/correct` dọn test: test chỉ khoá hình dạng implementation thì thay bằng formal model, test trên DB thật hoặc e2e. Nhưng **test bảo vệ hành vi bảo mật hoặc pháp lý thì giữ hết**. @cu30rry_ khuyên khi nhờ agent dọn test, bắt nó phân loại từng test ứng viên ("khoá hình dạng nội bộ" hay "bảo vệ hành vi bảo mật/pháp lý") và không đụng vào nhóm sau. Chỉ đưa tiêu chí xoá mà không đưa tiêu chí giữ thì test cần bảo vệ cũng có thể bị dọn.

Mỗi check mới phải được **chứng minh là fail trên một lỗi thật trong quá khứ**. Repo giữ một bảng *rule ↔ cơ chế enforce*. Nếu một rule đã có mà lỗi vẫn lặp lại, đó là tín hiệu phải đẩy rule lên cấp cao hơn. Trong bài nói, poteto gắn nhãn cấp thứ tư (review thủ công) là **"ngmi"**.

Các skill cùng tinh thần:

- `/no-comments` spawn **Comment Sicko**, một subagent "ghét comment" một cách cuồng nhiệt (là reviewer, không phải người viết code). Nó xoá comment kể lại code, đánh dấu `MUST KILL` vào symbol cần rename/extract/type lại để hành vi tự hiển nhiên, và chỉ tha cho license header, ràng buộc từ bên ngoài, doc comment của public API. Comment giải thích workaround thì sửa chính workaround bằng cấu trúc. Comment kiểu "đừng xoá"/"đừng đổi" thì đề xuất thay bằng cách rẻ nhất trong type, runtime check, test, lint CI, rồi mới xoá. @cu30rry_ khuyên mọi dự án nên dùng skill này, kể cả khi không dùng phần còn lại của pstack.
- `/no-prose` (v0.15.51) làm với văn bản cho agent (AGENTS.md, CLAUDE.md, rule, skill, doc kiến trúc/spec) điều mà `/correct` làm với lỗi lặp lại: chuyển thành code, type, lint, test rồi xoá văn bản. Phân biệt: **lặp lại cùng một lỗi → `/correct`; rule/doc ngày càng dày → `/no-prose`**. Nó đóng gói prompt poteto công bố:
  1. **Inventory**: liệt kê mọi doc/rule/skill kèm kích thước, phân loại từng claim: *lặp lại code/type* (xoá), *enforce được bằng máy* (chuyển thành linter, compiler check, typed API, test rồi xoá văn bản), *phán đoán không rút gọn được* (giữ nếu ngắn).
  2. **Prune & enforce**: đưa rule vào CI/lint/test trước, xoá văn bản chết, thu gọn instruction gốc chỉ còn những gì check tự động không bắt được.
  3. **Blinded ablation eval** trước khi giữ phần còn lại: 1–2 task thật có rubric khách quan; đăng ký trước luật cắt (ví dụ bỏ bộ văn bản lớn hơn trừ khi median hơn ít nhất 2 điểm); 3 replicate độc lập mỗi điều kiện, trên commit sạch chỉ khác phần văn bản: A = đầy đủ, B = chỉ domain, C = root tối thiểu (0 skill/doc). Kiểm transcript xem file nào thật sự được mở. Chấm mù diff + artifact bằng judge model riêng và probe test tự động.
  4. **Report**: scorecard, doc/skill chưa từng được mở, chỗ văn bản thêm vào gây hại hay có ích; xoá mọi thứ trượt luật cắt. Lỗi lặp lại thì biến thành test/lint, không viết thêm văn bản.
  Cùng bản này, eval mù được làm chặt hơn: cường độ eval theo quy mô thay đổi, đặt tiêu chí pass trước khi chạy, ưu tiên check tự động hơn judge model, đảo thứ tự A/B, kiểm thiên lệch "viết dài điểm cao hơn", và đối chiếu log thật để chắc model không nhìn trộm đáp án.
- `/reflect` khai thác transcript để tìm bài học bền vững và chuyển thành chỉnh sửa vào skill hiện có.
- `/automate-me` biến phong cách làm việc của bạn thành skill `mode` riêng.

Poteto: *"hầu hết văn bản không cấu trúc trong codebase là một khoản nợ"*. Có kỷ luật thì chạy eval, và bạn có thể bất ngờ thấy nó làm model kém đi. Tốt hơn là làm cho code tự hiển nhiên để không cần văn bản. "Kim tự tháp ngược" của poteto xếp thứ tự đầu tư thời gian: codebase → phân tích tĩnh → verification → ràng buộc bằng văn bản → review của người (hai mục cuối không khuyến khích). Các principle tương ứng: `encode-lessons-in-structure` (sắp viết cùng một chỉ dẫn lần thứ hai thì biến nó thành lint, flag, runtime check hoặc script, và đã sửa bằng cấu trúc thì không giữ chỉ dẫn văn bản), `subtract-before-you-add` (xoá chỉ dẫn thừa và template phô trương trước khi thêm).

**Routine nên lên lịch** (@cu30rry_): `/reflect` (cải thiện skill từ lịch sử hội thoại), `/correct` (commit và review comment gần đây → cơ chế tất định / skill / rule), `/maintain-verification-skill` (cập nhật verification skill và Feature Map), `/maintain-formal-verification-skill` (cập nhật formal verification skill).

RayFernando1337 gom tất cả lại thành một prompt cho repo:

```
Use /poteto-mode on this repo. First, find the mistakes agents and humans keep repeating here...
Then make each one impossible instead of documenting it. Try architecture first, then types,
then a lint whose error names the fix, then a test... (/no-comments)
(/create-formal-verification-skill)... Ship one verifiable PR per step, and prove each check
catches a real past mistake before you trust it.
```

---

## 9. Giao hàng và chạy qua đêm

- **Opening a PR** là bước kết thúc của *mọi* playbook: dùng worktree tách từ trunk, rebase thành các commit nhỏ, `/deslop`, tiêu đề conventional commits, body dạng briefing dưới 40 dòng.
- **Babysit** đưa PR hoặc stack tới trạng thái sẵn sàng merge (conflict, review thread, CI). **Shipping** kiểm chứng độc lập một stack xanh rồi land từ dưới lên.
- **Autonomous run / autopilot-full / autopilot-stack** dành cho việc dài, kết hợp với `/loop` của Cursor. `show-me-your-work` ghi log TSV cho mỗi quyết định (what, why, evidence, result) để bạn audit vào buổi sáng.

Guide chương 7 nêu bốn điều kiện cần có **trước** khi để agent tự chạy: bạn đã làm task này một lần, agent có đủ công cụ như bạn, mỗi giai đoạn đều tự chứng minh và có thể dừng dây chuyền, và các lỗi lặp lại đã được biến thành công cụ. Một "hợp đồng qua đêm" mẫu:

```
/poteto-mode im going to bed. migrate every caller to the new parser in a fresh worktree off <base>.
done means zero old callers, all parser fixtures pass, old api deleted.
keep a decision log. don't ask me before committing.
/loop until done. if you're truly stuck after a few hours, stop and write up why.
```

Vòng ngoài là bước tiếp theo. Automation `benny` (đi kèm repo) nghe báo cáo lỗi trên Slack, triage, rồi giao cho cloud agent tái hiện và có thể chuẩn bị một bản fix nháp. @chenchengpro nhắc rằng con số 2.500 PR/tháng chủ yếu đến từ lớp vòng ngoài này (Slack + Datadog + Sentry → cloud agent) cộng với verification. pstack chỉ là một phần, còn lớp này bạn phải tự dựng.

---

## 10. Bài học thiết kế rút ra

1. **Chỉ thị bằng ngôn ngữ tự nhiên càng ít càng tốt.** (@cu30rry_) Mỗi bản cập nhật pstack lại *nhỏ đi*: principle bị nén hoặc xoá. Model càng giỏi thì harness càng phải gọn. Cái gì đưa về dạng tất định được (script, type, lint) thì phải đưa về.
2. **Một entry point, nạp theo nhu cầu.** Tắt model invocation, định tuyến qua playbook, nạp principle khi cần. Context sạch thì ít "AI slop".
3. **Cho tự do trong một ngữ cảnh đủ dùng.** Không trói agent bằng quy trình cứng. Chỉ cho nó mục tiêu, cách kiểm chứng và quyền hành động.
4. **Bằng chứng hơn lời khẳng định.** Repro trước rồi mới fix, finding phải chạy được, con số phải giải thích được, "inconclusive" không phải pass.
5. **Codebase là nguồn sự thật duy nhất.** Feature map là bộ nhớ nén của code. Plan dùng xong thì xoá. Docs xếp cuối.
6. **Đổi chi phí review lấy chi phí công cụ.** Đầu tư vào verification CLI như hạ tầng, thậm chí có người trực on-call cho nó.
7. **Prompt nên hơi "hoang tưởng".** Poteto: *"make this 100x faster"*, *"delete half the codebase without breaking anything"*, *"turn every bug we've ever fixed into a property test"*, *"find all implicit invariants, formally prove them or find counterexamples"*. Đặt mục tiêu tham vọng và để verification giữ chất lượng.
8. **Chống phình code.** Các principle `redesign-from-first-principles`, `subtract-before-you-add`, `attack-the-premise` giúp chặn vòng "implement → review → phát hiện phình → làm lại". Một lỗi hay gặp: agent tự viết lại thư viện thay vì dùng thư viện có sẵn (@Vtrivedy10). Nên tham gia sớm ở các quyết định lớn.

## 11. Giới hạn và lưu ý

- **Tốn token.** Arena, swarm, interrogate và panel đa model rất đắt. @cu30rry_ đề xuất dùng custom principles để tách flow cho PR nhỏ.
- **Gắn chặt với Cursor**: Cloud Agents, Automations, Bugbot, `/loop`, plugin `cursor-team-kit` (`/deslop`, `control-ui`). Trên Claude Code có adapter, nhưng những bước chỉ Cursor có sẽ bị bỏ qua.
- **Chi phí gián tiếp của việc không cho model tự gọi skill.** Mỗi lần skill này gọi skill khác thêm một bước đọc file và thêm context (@chenchengpro).
- **Nền tảng phải có trước.** Thiếu verification thì nhiều agent hơn chỉ *đắt hơn chứ không đáng tin hơn*.
- **Không phải bùa hộ mệnh.** pstack bổ sung *kỷ luật kỹ thuật* chứ không nâng trần trí tuệ của model. Với thay đổi nhỏ, chạy toàn bộ flow là "dùng dao mổ trâu giết gà" (@dohewater). `/arena` và các skill fan-out khác thường không cần khi token có hạn (@CyanCloud77).
- **Đừng tự xây harness.** Software factory/harness tự chế là cái hố, trừ khi đó chính là sản phẩm của bạn. Dùng pstack làm nền và chỉ thêm thứ sản phẩm thật sự cần (@cu30rry_).

## 12. Lộ trình áp dụng gợi ý

1. Cài pstack, chạy `/setup-pstack`.
2. Chạy `/create-verification-skill` cho dự án chính và đầu tư vào CLI cho đến khi nó ổn định. Lên lịch chạy `/maintain-verification-skill` hằng ngày.
3. Dùng `/poteto-mode` + "repro first / verify" cho bug và feature hằng ngày. Dùng `/how`, `/why`, `/teach` trước khi động vào code lạ.
4. Mỗi khi phải sửa agent lần thứ hai cho cùng một lỗi, chạy `/correct`. Khi AGENTS.md/rule bắt đầu phình, chạy `/no-prose`. Sau mỗi `/poteto-mode` có logic trạng thái, chạy `/statechart`.
5. Khi đã tin được agent: dùng prototype, arena, interrogate cho quyết định lớn, rồi chuyển sang autonomous run, cloud agents, và automation (benny) cho vòng ngoài.

---

**Nguồn:** README pstack · Guide · poteto Part 1 · poteto Part 2 · Talk AIE · ví dụ verification skill: poteto/verification-skill-example · nhận xét của @cu30rry_, @chenchengpro, @RayFernando1337, @savvy_luvvvv, @0xg4tsby, @0xSoural, @dohewater, @TheCoderBtw, @letstri, @qiwihuix, @CyanCloud77, @fiapp_pro, @hdoria, @Vtrivedy10, @bao3, @ChatGptAstra, @star_flow_ai · poteto: tweet "delusional prompts", tweet "unstructured text is a liability" và prompt audit (nguồn của `/no-prose`).
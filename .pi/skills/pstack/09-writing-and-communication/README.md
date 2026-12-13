# 09-writing-and-communication

Nhóm này gồm các skill để viết tài liệu kỹ thuật, biên tập văn bản và diễn đạt lại nội dung bằng ngôn ngữ dễ hiểu.

## Các skill

### [technical-writing](technical-writing/SKILL.md)

- **Công dụng:** Hướng dẫn viết và rà soát tài liệu theo cấu trúc Diátaxis, phong cách Google developer và quy tắc STE, Global English.
- **Khi dùng:** Khi viết hoặc rà soát tài liệu, RFC, README, mô tả PR hoặc thông điệp commit.
- **Lưu ý:** Skill yêu cầu áp dụng `unslop` cho tài liệu mà nó chỉnh sửa. Quy tắc Diátaxis không áp dụng cho mô tả PR và thông điệp commit.

### [unslop](unslop/SKILL.md)

- **Công dụng:** Tìm và sửa các kiểu diễn đạt thường gặp trong văn bản AI, đồng thời giữ nguyên ý nghĩa và giọng văn dự định.
- **Khi dùng:** Khi biên tập bất kỳ văn bản nào để loại bỏ các kiểu diễn đạt được liệt kê trong skill.
- **Lưu ý:** Các số quy tắc là mã định danh ổn định; số bị khuyết không có nghĩa là quy tắc bị thiếu trong danh sách.

### [bro](bro/SKILL.md)

- **Công dụng:** Diễn đạt lại tin nhắn gần nhất bằng ngôn ngữ đời thường, không dùng thuật ngữ chuyên môn.
- **Khi dùng:** Khi cần nói lại nội dung gần nhất cho rõ và ngắn gọn hơn.
- **Lưu ý:** Skill chỉ yêu cầu diễn đạt lại tin nhắn gần nhất.

### [no-prose](no-prose/SKILL.md)

- **Công dụng:** Rà soát tài liệu và chỉ dẫn cho agent, chuyển các quy tắc có thể tự động kiểm tra thành code, type, lint hoặc test; đánh giá mù để quyết định phần văn bản nào đáng giữ lại.
- **Khi dùng:** Khi muốn rút gọn `AGENTS.md`, quy tắc, skill hoặc tài liệu kiến trúc mà không làm mất chỉ dẫn hữu ích.

## Kết hợp các skill

- **Quy trình được `technical-writing` nêu rõ:** Viết hoặc rà soát tài liệu bằng `technical-writing`, rồi áp dụng `unslop` để tìm và sửa các kiểu diễn đạt AI. Đây là hướng dẫn có trong skill.
- **Quy trình gợi ý:** Dùng `bro` để diễn đạt lại một tin nhắn khó hiểu, rồi rà soát bản diễn đạt bằng `unslop`. Đây là cách phối hợp tham khảo, không phải quy trình được các skill quy định.

Các skill này được lấy từ Cursor và sao chép vào pi. Chưa có bảo đảm chúng tương thích với pi; có thể cần chỉnh đường dẫn hoặc công cụ, agent riêng.

# Tìm và đọc công bố gốc

Quét cho mọi mã, vì sự kiện quan trọng nhất thường không để dấu vết trong `tables.md`. Sau đó đào sâu khi một quyền, sự kiện bảng cân đối hoặc cảnh báo cần xác nhận, hoặc luận điểm phụ thuộc số sstock không có (kế hoạch năm, doanh số, thuyết minh nợ, tỷ lệ sở hữu).

## Thứ tự nguồn

1. **Trang quan hệ nhà đầu tư của doanh nghiệp** (`company.website` trong `raw/company.json`; lấy URL thật từ menu trang chủ): BCTC hợp nhất kỳ mới nhất, BCTC kiểm toán năm gần nhất, bản tin nhà đầu tư, nghị quyết, giao dịch người nội bộ.
2. **HOSE/HNX/VSDC** cho GDKHQ, ngày chi trả, kết quả phát hành.
3. **Báo chí** để tìm ra sự kiện và lấy dự báo của bên thứ ba. Trong báo cáo, ghi rõ đây là nguồn báo chí; số BCTC lấy từ BCTC.

## Quét và đọc tin

```bash
D=<skill>/scripts/disclosures.py; E=<workdir>/evidence
python3 $D scan <MÃ> "<tên ngắn>" --dir $E      # 9 chủ đề, 12 tháng, danh sách đánh số
python3 $D read 3 7 12 --dir $E                 # đọc theo số; toàn văn lưu ở $E/news_<số>.txt
python3 $D news "<truy vấn hẹp>" --dir $E       # đào tiếp một sự kiện, nối vào cùng danh mục
```

Tiêu đề chỉ để định vị sự kiện; trích số sau khi đã đọc bài. `scan` chỉ giữ tiêu đề có mã hoặc tên ngắn, và tối đa 6 tin mỗi truy vấn: chủ đề nào đông tin hoặc trống bất thường thì dùng `news` với từ khóa hẹp hơn. Nguồn bổ sung: `https://cafef.vn/<mã>.html`; `https://www.tinnhanhchungkhoan.vn/tim-kiem.html?q=<từ khóa>`; `https://vietnambiz.vn/tim-kiem.htm?keywords=<từ khóa>`. Trang trả 200 với 0 kết quả thường là nội dung nạp bằng JavaScript: đổi nguồn.

Cách đọc các chủ đề dễ bị hiểu nông:

- **Cổ đông lớn:** khi khối ngoại bán ròng kéo dài, tìm **bên mua đối ứng** và lấy tỷ lệ mới nhất. ACB 2026: ngoại bán ròng 8.461 tỷ, trong khi nhóm Âu Lạc tăng từ 5,01% (tháng 3) lên 9,59% (tháng 11); tin tháng 4 đã lỗi thời.
- **Thanh tra, xử phạt:** gom theo **mẫu hình** (cùng một lỗi ở nhiều chi nhánh/công ty con) rồi đặt cạnh nợ xấu hoặc dòng tiền; ghi cả phần kết luận có lợi và số tiền.
- **Kế hoạch năm:** ngoài % hoàn thành, tính phần còn lại cho các quý chưa công bố và so với quý gần nhất.
- **Dự báo CTCK:** ghi ngày, bội số mục tiêu và **giả định trọng yếu**, rồi đối chiếu hướng của giả định với số liệu quý. MBS dự phóng ACB 2027 với chi phí dự phòng giảm 9% trong khi nợ xấu hình thành đang tăng: nêu mâu thuẫn, không dùng giá mục tiêu làm luận cứ.

## Đọc PDF scan

Nhiều BCTC là ảnh: `pdftotext` ra gần như rỗng (NLG Q3/26: 59 trang, 59 byte). Khi đó:

1. Lưu PDF vào `<workdir>/evidence/`; trang IR thường đi qua hai lớp (danh mục → trang chi tiết → liên kết `.pdf`).
2. Runtime `ipython`: `from disclosures import transcribe; pages = await transcribe(harness, pdf, range(1, 16))`. Mỗi trang một model call, tối đa 100 trang mỗi cell; kết quả lưu ở `<pdf>.pages.json`, chạy lại chỉ gọi trang lỗi. Runtime khác: `pdftoppm -r 110 -f <đầu> -l <cuối> -png <file>.pdf <tiền tố>` rồi xem ảnh theo mục **Look**.
3. Đọc phạm vi, kỳ kế toán, bảng cân đối, KQKD, LCTT trước; sau đó chỉ các thuyết minh có số tham chiếu cần kiểm tra: sự kiện trong kỳ, tiền, đầu tư tài chính, tồn kho, vay, vốn chủ, CĐ không kiểm soát, doanh thu, thu nhập/chi phí tài chính.
4. Đối chiếu ít nhất tổng tài sản, LNST công ty mẹ và nợ vay với sstock để xác nhận đúng kỳ, phạm vi hợp nhất và đơn vị. Bản chép có thể sai chữ số: mỗi số đưa vào báo cáo phải khớp một phép cộng (chi tiết = tổng, tài sản = nguồn vốn, ba dòng LCTT = thay đổi tiền) hoặc được xem lại trên ảnh.

## Ghi nhận

- Chỉ dùng tài liệu công bố tới ngày lập báo cáo; ghi URL và trang/thuyết minh. BCTC quý thường chưa soát xét: nêu điều này. Khi bản soát xét/kiểm toán cùng kỳ đã ra, dùng bản đó và ghi chênh lệch với số SSTOCK.
- Số kỳ so sánh trong báo cáo mới có thể đã trình bày lại. Khi lệch, nêu cả hai số và kiểm tra dấu của tiêu chí chấm điểm có đổi không; với CFO, theo [cầu nối LCTT](cashflow-reconciliation.md).
- Người nội bộ **đăng ký** mua khác **đã** mua. So khối lượng với GTGD TB20 và kiểm tra giao dịch chiều ngược lại trong hai năm.

**Xong khi:** mỗi mục cần xác nhận có trạng thái đã xác nhận (nguồn, trang) hoặc chưa xác nhận (đã tìm ở đâu), và mỗi chủ đề của `scan` có kết quả đã đọc, lý do bỏ qua hoặc "không tìm thấy".

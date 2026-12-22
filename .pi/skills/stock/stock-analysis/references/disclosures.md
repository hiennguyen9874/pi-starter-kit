# Tìm và đọc công bố gốc

Dùng khi một quyền, sự kiện bảng cân đối hoặc cảnh báo trong `tables.md` cần xác nhận, hoặc khi luận điểm phụ thuộc số mà sstock không có (kế hoạch năm, doanh số, thuyết minh nợ, tỷ lệ sở hữu).

## Thứ tự nguồn

1. **Trang quan hệ nhà đầu tư của doanh nghiệp** (`company.website` trong `raw/company.json`; lấy URL thật từ menu trang chủ): BCTC hợp nhất kỳ mới nhất, BCTC kiểm toán năm gần nhất, bản tin nhà đầu tư, nghị quyết, giao dịch người nội bộ.
2. **HOSE/HNX/VSDC** cho GDKHQ, ngày chi trả, kết quả phát hành.
3. **Báo chí** để tìm ra sự kiện và lấy dự báo của bên thứ ba. Trong báo cáo, ghi rõ đây là nguồn báo chí; số BCTC lấy từ BCTC.

Tìm tin và mở bài gốc bằng [disclosures.py](../scripts/disclosures.py): `python3 <skill>/scripts/disclosures.py news "<MÃ> <chủ đề>" "<tên DN> <chủ đề>"`, rồi `… read "<url>"` (tự giải liên kết Google News). Tiêu đề chỉ để định vị sự kiện; trích số sau khi đã đọc bài. Nguồn bổ sung: trang theo mã `https://cafef.vn/<mã>.html`; `https://www.tinnhanhchungkhoan.vn/tim-kiem.html?q=<từ khóa>`; `https://vietnambiz.vn/tim-kiem.htm?keywords=<từ khóa>`. Trang trả 200 với 0 kết quả thường là nội dung nạp bằng JavaScript: đổi nguồn.

Quét đủ các nhóm trong 12 tháng: KQKD và kế hoạch · quyền và phát hành · M&A, thoái vốn · nợ và trái phiếu · thanh tra, xử phạt · thay đổi lãnh đạo · giao dịch nội bộ và cổ đông lớn · thêm/loại khỏi rổ chỉ số.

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

**Xong khi:** mỗi mục cần xác nhận có trạng thái đã xác nhận (nguồn, trang) hoặc chưa xác nhận (đã tìm ở đâu), và mỗi nhóm quét ở trên có kết quả hoặc ghi "không tìm thấy".

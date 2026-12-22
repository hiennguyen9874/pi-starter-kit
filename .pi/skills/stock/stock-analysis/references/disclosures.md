# Tìm và đọc công bố gốc

Dùng khi một quyền, sự kiện bảng cân đối hoặc cảnh báo trong `tables.md` cần xác nhận, hoặc khi luận điểm phụ thuộc số mà sstock không có (kế hoạch năm, doanh số, thuyết minh nợ, tỷ lệ sở hữu).

## Thứ tự nguồn

1. **Trang quan hệ nhà đầu tư của doanh nghiệp** (`company.website` trong `raw/company.json`; lấy URL thật từ menu trang chủ): BCTC hợp nhất kỳ mới nhất, BCTC kiểm toán năm gần nhất, bản tin nhà đầu tư, nghị quyết, giao dịch người nội bộ.
2. **HOSE/HNX/VSDC** cho GDKHQ, ngày chi trả, kết quả phát hành.
3. **Báo chí** để tìm ra sự kiện và lấy dự báo của bên thứ ba. Trong báo cáo, ghi rõ đây là nguồn báo chí; số BCTC lấy từ BCTC.

Tìm nhanh tiêu đề: RSS Google News `https://news.google.com/rss/search?hl=vi&gl=VN&ceid=VN:vi&q=<từ khóa>`; trang theo mã `https://cafef.vn/<mã>.html`; `https://www.tinnhanhchungkhoan.vn/tim-kiem.html?q=<từ khóa>`; `https://vietnambiz.vn/tim-kiem.htm?keywords=<từ khóa>`. Trang trả 200 với 0 kết quả thường là nội dung nạp bằng JavaScript: đổi nguồn.

Quét đủ các nhóm trong 12 tháng: KQKD và kế hoạch · quyền và phát hành · M&A, thoái vốn · nợ và trái phiếu · thanh tra, xử phạt · thay đổi lãnh đạo · giao dịch nội bộ và cổ đông lớn · thêm/loại khỏi rổ chỉ số.

## Đọc PDF scan

Nhiều BCTC là ảnh: `pdftotext` ra gần như rỗng (NLG Q3/26: 59 trang, 59 byte). Khi đó:

1. Lưu PDF vào `<workdir>/evidence/`, đổi trang sang PNG: `pdftoppm -r 75 -f <đầu> -l <cuối> -png <file>.pdf <tiền tố>`.
2. Ghép 3 trang một ảnh rồi xem theo mục **Look** của runtime. Tăng `-r` cho trang chữ nhỏ.
3. Đọc bảng cân đối, KQKD, LCTT trước; sau đó chỉ các thuyết minh có số tham chiếu cần kiểm tra: sự kiện trong kỳ, tiền, đầu tư tài chính, tồn kho, vay, vốn chủ, CĐ không kiểm soát, doanh thu, thu nhập/chi phí tài chính.
4. Đối chiếu ít nhất tổng tài sản, LNST công ty mẹ và nợ vay với sstock để xác nhận đúng kỳ, phạm vi hợp nhất và đơn vị. Xóa PNG tạm, giữ PDF.

## Ghi nhận

- Chỉ dùng tài liệu công bố tới ngày lập báo cáo; ghi URL và trang/thuyết minh. BCTC quý thường chưa soát xét: nêu điều này.
- Số kỳ so sánh trong báo cáo mới có thể đã trình bày lại. Khi lệch, nêu cả hai số và kiểm tra dấu của tiêu chí chấm điểm có đổi không; với CFO, theo [cầu nối LCTT](cashflow-reconciliation.md).
- Người nội bộ **đăng ký** mua khác **đã** mua. So khối lượng với GTGD TB20 và kiểm tra giao dịch chiều ngược lại trong hai năm.

**Xong khi:** mỗi mục cần xác nhận có trạng thái đã xác nhận (nguồn, trang) hoặc chưa xác nhận (đã tìm ở đâu), và mỗi nhóm quét ở trên có kết quả hoặc ghi "không tìm thấy".

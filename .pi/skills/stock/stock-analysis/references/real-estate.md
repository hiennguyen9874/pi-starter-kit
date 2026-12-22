# Bất động sản nhà ở (ngành Bất động sản, sectorId 3)

Dùng ở bước 3–5, bổ sung cho mục "Phi tài chính" trong [analysis-framework.md](analysis-framework.md). Trục phân tích là **chuỗi chuyển đổi**: doanh số ký bán → tiền khách trả trước → bàn giao (doanh thu) → tiền thực thu. Mỗi mắt xích lệch pha nhau nhiều quý, nên một quý KQKD không nói lên sức khỏe doanh nghiệp. sstock chỉ có mắt xích giữa; doanh số, tiến độ dự án, kỳ hạn nợ lấy theo [công bố gốc](disclosures.md).

Các số NLG là **ca kiểm chứng 21/12/2026**, không phải giả định cho mã khác.

## Lợi nhuận: khối lượng, biên hay khoản một lần

- **Khối lượng hay biên:** lợi nhuận giảm trong khi biên gộp đứng yên là thiếu bàn giao; biên gộp mảng nhà đất giảm mới là áp lực giá bán/giá vốn. Tính biên theo mảng từ thuyết minh doanh thu và giá vốn: chuyển nhượng dự án có thể kéo lệch biên gộp chung (NLG 9T/26: 490 tỷ chuyển nhượng, biên 2,5%; mảng nhà đất 56%; gộp chung 38%).
- **Chi phí cố định:** đặt chi phí bán hàng + quản lý + tài chính cạnh lãi gộp quý. NLG Q3/26: 213 so với 151 tỷ, nên LNST quý còn 4,8 tỷ dù biên gộp 46%.
- **Lãi bán vốn dự án** nằm trong `financialProfit`; lãi đánh giá lại và chi phí bồi hoàn cho đối tác thường đi cùng giao dịch đó. Chuẩn hóa theo [chất lượng lợi nhuận](nonfinancial-quality.md).
- **Lãi liên doanh:** dự án đồng kiểm soát chỉ về một dòng lãi liên kết. Lập bảng tỷ lệ sở hữu từng dự án trọng điểm để biết doanh số công bố có bao nhiêu sẽ vào doanh thu hợp nhất.

## Phép thử kế hoạch năm

Chạy khi còn ít nhất một quý chưa công bố:

```text
cần_thêm = kế hoạch − lũy kế          (doanh thu, LNST công ty mẹ, doanh số)
độ_phủ   = buyerAdvancesShort / doanh thu cần_thêm
```

Độ phủ < 1 nghĩa là phần khách đã trả chưa đủ lấp doanh thu còn thiếu; phần còn lại phải đến từ tiền thu khi bàn giao hoặc bán vốn/dự án. Đây là phép sàng lọc, vì khách chỉ trả trước một phần giá trị hợp đồng; dùng backlog chưa ghi nhận nếu doanh nghiệp công bố. NLG 9T/26: đạt 17,8% kế hoạch LNST, độ phủ 3.192 / 5.608 = 0,57.

Dùng niên độ của doanh nghiệp, đúng cơ sở LNST của kế hoạch (hợp nhất hay công ty mẹ). Đặt cạnh **thành tích kế hoạch** 2–3 niên độ trước (thực hiện / kế hoạch) và **dự báo hàm ý** của bên thứ ba: dự báo cả năm − lũy kế = phần còn lại họ tin sẽ đạt. TCH: đạt 46% kế hoạch sau 6 tháng nhưng niên độ trước chỉ hoàn thành 15%, nên kế hoạch không dùng làm P/E cơ sở.

Đưa mức LNST quý tới cần có vào kịch bản, đặt cạnh LNST cùng quý năm trước sẽ rời cửa sổ TTM.

## Bảng cân đối

- **Đổi phạm vi hợp nhất:** cảnh báo "giả thuyết ngừng hợp nhất" trong `tables.md` cần xác nhận trước khi đọc tồn kho. NLG Q4/25: tồn kho -9.174 tỷ do Izumi giảm từ 65,15% xuống 50% sở hữu, không phải bán được hàng. Sau mốc này, so YoY bằng thuyết minh cùng phạm vi hoặc ghi không so được.
- **Bảng theo dự án:** với các dự án lớn nhất, ghép tồn kho, người mua trả trước, doanh thu đã ghi nhận, tỷ lệ sở hữu của công ty mẹ và thay đổi từ đầu niên độ. Tách tiền đất dự án mới khỏi hàng chưa bán. Dự án đang bàn giao có trả trước cạn dần mà dự án kế tiếp chưa thu tiền là **khoảng trống bàn giao** của các quý sau; `buyerAdvancesChangeQoQ` là tín hiệu sớm. Số ngày tồn kho của chủ đầu tư thường tính bằng nhiều năm vì gồm quỹ đất, nên chỉ so với chính nó khi phạm vi không đổi.
- **Tiền:** `tables.md` cảnh báo khi tiền ròng đổi dấu theo định nghĩa. Bóc theo thuyết minh: tiền và tương đương + tiền gửi có kỳ hạn; để riêng khoản cho bên liên quan vay, tiền phong tỏa và kinh phí bảo trì.
- **Tường đáo hạn:** lập bảng trái phiếu và vay theo ngày đáo hạn, lãi suất, tài sản bảo đảm; đặt phần đến hạn 12 tháng cạnh tiền. Theo dõi lãi suất thả nổi đổi giữa hai kỳ báo cáo.
- **Trả lãi:** `ebitOverFinExpenseTTM` có mẫu số lẫn chi phí tài chính một lần. Tính lại (LNTT + chi phí đi vay)/chi phí đi vay, và nhớ một phần lãi vay còn được vốn hóa vào tồn kho.

## Dòng tiền

CFO âm khi gom đất và xây dựng là bình thường; đọc CFO theo năm qua cả chu kỳ và hỏi **ai tài trợ**: khách trả trước, nợ vay, cổ đông (quyền mua), đối tác góp vốn vào dự án, bán vốn hay **rút tiền gửi**. Công ty không nợ vẫn cạn tiền: đặt tiền còn lại cạnh tiền đất phải nộp, chi xây dựng và phần góp thêm khi công ty con phát hành quyền mua. Tài trợ bằng đối tác làm lợi ích CĐ thiểu số tăng và phần lợi nhuận tương lai của công ty mẹ giảm.

## Định giá

- Thước đo chính là RNAV theo dự án; sstock không có, nên tìm ước tính của CTCK (ghi ngày, giả định và số nguồn; một nguồn qua báo chí là độ tin cậy thấp) hoặc ghi giới hạn. P/B là proxy thấp vì đất ghi theo giá vốn, nhưng chỉ đáng giá khi quỹ đất chuyển được thành lợi nhuận.
- Đặt P/B cạnh ROE TTM và **lãi suất trái phiếu của chính doanh nghiệp**: ROE thấp hơn chi phí vốn là lý do cho P/B dưới 1. Không có trái phiếu thì dùng lãi suất tiền gửi của chính doanh nghiệp (thuyết minh tiền gửi) làm **sàn** chi phí vốn. So mã cùng ngành bằng cột P/E, P/B, ROE trong `tables.md` trước khi gọi là rẻ.
- P/E ngành dao động mạnh theo vài doanh nghiệp bàn giao lớn; kiểm tra tăng trưởng LNST ngành trước khi dùng tiêu chí "P/E vs ngành". Trình bày P/E ba cơ sở: TTM, TTM chuẩn hóa, theo kế hoạch năm.

## Pháp lý và bối cảnh

- Tìm kết luận thanh tra, tiền sử dụng đất bổ sung, điều chỉnh quy hoạch, giấy phép bán hàng của các dự án trọng điểm. Nghĩa vụ chưa có số thì ghi "chưa định lượng", không ước đoán.
- Lãi suất vay mua nhà, tỷ lệ hấp thụ, và chính sách hỗ trợ lãi suất của chủ đầu tư: hỗ trợ càng dài thì doanh số càng cần chiết khấu khi quy ra tiền.

**Xong khi:** báo cáo có (1) nguyên nhân thay đổi lợi nhuận tách theo khối lượng, biên mảng và khoản một lần; (2) phép thử kế hoạch năm hoặc lý do không có kế hoạch; (3) tiền ròng theo thuyết minh và bảng đáo hạn nợ; (4) trạng thái phạm vi hợp nhất và tỷ lệ sở hữu dự án trọng điểm; (5) P/B đặt cạnh ROE và chi phí vốn, kèm giới hạn RNAV; (6) nghĩa vụ pháp lý đã biết và phần chưa định lượng.

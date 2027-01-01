# decisions: các quyết định thiết kế đã bị thay

Chỉ ghi khi một **quyết định hoặc thiết kế đã bị thay** và còn giá trị tham khảo (xem `AGENTS.md` mục 3). Mỗi mục: ngày, cái cũ, cái mới, lý do. Mục mới thêm vào cuối. Nguồn các mục dưới: Handoff Log của `AGENTS.md` cũ (nay chỉ còn trong lịch sử git).

## 2026-12-01: Font chữ
- Cũ: Bebas Neue / ExcelsiorSans / Mikodacs.
- Mới: D-DIN chỉ cho số, Barlow cho mọi chữ còn lại (`docs/DESIGN.md` §2 mục 23, §11b).
- Lý do: chủ dự án muốn theo phong cách Honkai Star Rail; D-DIN không có dấu tiếng Việt nên cần Barlow.

## 2026-12-01: Hit-stop và rung màn hình (Juice-1)
- Cũ: hit-stop 40 ms khi quái chết, 100 ms khi hạ Boss; chí mạng có rung màn hình.
- Mới: chỉ hit-stop 100 ms khi hạ Boss (chỉ khựng hình ảnh, không dừng `simTime`); quái thường không hit-stop; chí mạng không hit-stop và không rung.
- Lý do: chủ dự án chỉnh sau khi test J1a.

## 2026-12-01: Né và hành vi quái (GĐ2)
- Cũ: né thành công tạo đệm 350 ms bỏ qua va chạm thân.
- Mới: né thành công cho bất tử nhấp nháy 600 ms (`PLAYER.DODGE_INVINCIBLE_MS`); quái va chạm khi người chơi đang bất tử hoặc vừa né thì không chết.
- Cũ: Tam giác và Vuông có telegraph; quái trật +50% (nhắm) / +25% (không nhắm), trần ×3,5; trần 14 quái cùng lúc.
- Mới: Tam giác và Vuông không telegraph, chỉ đi xuống; quái trật +10% / +5%, trần ×1,5 / ×1,25; sinh quái theo bậc số quái đang sống, tối đa 18.
- Lý do: chủ dự án chốt 6 điểm khi hoàn thiện GĐ2 (sau đó chỉnh thêm Máy bay giấy đứng yên 3,5s → 2s, Vuông zic-zac ngang 1,6 → 1,0).

## 2026-12-02: Hồi chiêu làm chậm tách riêng khỏi điểm hồi chiêu X
- Cũ: "Hồi chiêu +N%" (làm chậm) là X âm cộng chung vào điểm hồi chiêu thô X (`docs/DESIGN.md` §2 mục 21 cũ).
- Mới: tách riêng làm chậm (`cooldownSlow`) khỏi `X` (`cdrRaw`); cooldown = `(gốc + chỉnh giây) × (1 − CDR_thực(X)) × (1 + tổng làm chậm)`.
- Lý do: chủ dự án chốt không để làm chậm triệt tiêu thẳng vào X dương (tránh việc các cấp −10% CDR bị vô nghĩa khi gặp Hợp Thể +500% hoặc phá soft lock).

## 2026-12-03: Cân bằng Hạt Năng Lượng, Đạn Chùm, Trợ Thủ, Sốc Điện và HP quái
- Cũ: Hạt Năng Lượng (xanh/tím, 0,2s, Hạt Tích Điện +0,5s, tốc độ 11, bắn cùng lúc, Pháo Sáng 360°); Đạn Chùm (Đạn Năng Lượng Lv9) số lượng ×5; Sốc Điện dài 260 px; Trợ Thủ bắn cùng lúc, Hợp Thể +15 phát/trợ thủ, Bầy Đàn toàn màn hình và phải quay về tàu; HP quái tăng 1,10^phút và +1%/cấp.
- Mới: Hạt Năng Lượng giữ tên gốc, màu vàng, 0,75s (mờ dần 0,1s khi tắt), tốc độ 8,8 (−20%), xuyên địch 1 lần, bắn chuỗi 0,1s/phát (hết chuỗi mới hồi chiêu), Hạt Tích Điện +2,5s, Pháo Sáng tỏa 85° phía trước; Đạn Chùm ×3; Sốc Điện dài 520 px (giữ sét răng cưa, sát thương dọc tia thẳng khi chưa nâng cấp giật lan); Trợ Thủ đạn to/sáng hơn, bắn/lao theo chuỗi 0,1s (hết chuỗi mới hồi chiêu), Hợp Thể +5 phát/trợ thủ, Bầy Đàn tầm 520 px và không cần quay về tàu mới đánh tiếp; HP quái tăng 1,30^phút và +4%/cấp.
- Lý do: chủ dự án tinh chỉnh sau khi test GĐ5.

## 2026-12-03: Cân bằng Đạn Bắn Tỉa, Bom Lửa, Sốc Điện và tần suất spawn
- Cũ: Đạn Bắn Tỉa bắn dồn lặp lên các mục tiêu nếu thiếu số lượng địch; tần suất spawn túi 500/1500/2000 ms; Bom Lửa gốc 210%; Sốc Điện xuất hiện tức thì; Công Suất Lớn dài ×2, sát thương ×1,3, hồi chiêu −15%; Siêu Dẫn sát thương ×1,75, hồi chiêu +30%.
- Mới: Đạn Bắn Tỉa chỉ bắn tối đa 1 đòn mỗi kẻ địch (không bắn dồn); tần suất spawn 0–5: 300 ms, 6–10: 1000 ms, 11–18: 1700 ms; Bom Lửa gốc 250%; Sốc Điện (gồm cả Điện Cảm) phóng tia ra trong 0,2s (riêng Siêu Dẫn giữ nguyên hình ảnh); Công Suất Lớn đổi thành 50% tỉ lệ ×2 sát thương từng dòng + hồi chiêu −15%; Siêu Dẫn tăng sát thương ×3, hồi chiêu +40%.
- Lý do: chủ dự án cân bằng lại trước GĐ6 sau khi hoàn tất Juice-2.

## 2026-12-03: Thành tựu roguelite, thưởng tàu Lv 2 (×1,1 ST) và +300% EXP ở Lv 1
- Cũ: Mỗi tàu khởi đầu kỹ năng tương ứng ở Lv 1; Lv 1 hiệu suất EXP 0%; 8 thành tựu gồm 4 mục cũ gắn điểm số/khiên/độ khó (`score_500`, `untouchable`, `shield_master`, `hard_300`).
- Mới: Chọn tàu vào trận ở **Lv 2** kỹ năng tương ứng và **×1,1 sát thương** kỹ năng đó; khi ở **cấp 1** nhận thêm **+300% hiệu suất EXP**; xóa 4 thành tựu cũ không đạt được, mở rộng thành **12 thành tựu** gắn thẳng với vòng lặp roguelite.
- Lý do: chủ dự án bổ sung sau khi thử nghiệm Hangar và bản cập nhật GĐ6.

## 2026-12-03: Chọn màn, Vô tận, Boss 3/6/9p và cân bằng đợt 12 mục
- Cũ: Không có màn chọn màn; Boss Wave ở 4p/7p/10p (thắng tạm ở 7p); Endless làm sau cùng; Format Wave hồi chiêu 60s; Hợp Thể +10 phát/trợ thủ; Hạt tích điện tick 0,45s; 12 thành tựu (gồm `dodge_master`); tốc độ Tam giác/Vuông cũ; HP gốc 200/160/130/100 × 2 và +4%/lv; sát thương quái và đạn chung gốc 15.
- Mới: Thêm màn chọn màn (Màn 1: Biển Ngân Hà + lưu kỷ lục cao nhất) và mở khóa chế độ Vô tận sau khi thắng màn lần đầu; Boss mỗi 3p (3p/6p/9p), thắng ở 9p; Format Wave 45s; Hợp Thể +7; Hạt tích điện 0,5s; xóa `dodge_master` (còn 11 thành tựu); tốc độ Tam giác & Vuông `4,5`; Base HP 500/380/360/300 (`GLOBAL_MUL = 1`) và +5%/lv; sát thương va chạm 30, đạn quái/Boss 20 (tạo hình sao 8 cánh tương phản cao).
- Lý do: chủ dự án điều chỉnh nhịp trận, độ rõ của đạn địch, tiến trình chọn màn và cân bằng chỉ số.

## 2026-12-03: Cân bằng đợt 10 mục (Boss HP 6.000, độ khó 10s & EXP)
- Cũ: Boss dùng Base HP Tròn (440) × 16; Tinh anh ×4, Siêu cấp ×8; HP quái 1,25^phút và +5%/lv; độ khó trong trận 30s đầu 0,5 sau đó 1 + 0,25 × số Boss; sát thương va chạm 30 / đạn 20; chu kỳ spawn túi 300/1000/1700 ms; đường EXP cũ (từ 30 + 10·Lv).
- Mới: Boss dùng Base HP riêng 6.000 (không còn hệ số nhân bậc); Tinh anh ×3, Siêu cấp ×6; HP quái 1,23^phút và +4%/lv; độ khó trong trận 10s đầu 0,5 sau đó `1 + 0,2 × số Boss × ĐộKhóMàn`; sát thương va chạm 20 / đạn 15; chu kỳ spawn 0–4: 250ms, 5–7: 1000ms, 8–11: 1500ms, 12–18: 2500ms; thêm +2 Tròn thường, +1 Tam giác thường vào mọi túi quái; hạ đường EXP (từ 20 + 10·Lv).
- Lý do: chủ dự án cân bằng lại độ khó đầu trận, áp lực sát thương địch, HP Boss/tinh anh/siêu cấp và tốc độ lên cấp.

## 2026-12-03: Reset tiến độ toàn phần, nhạc menu, thẻ bị động và công thức HP
- Cũ: Màn hình hỏi `resetPromptScreen` khi khởi động; nút "Reset thành tựu" chỉ xóa thành tựu; giảm tỉ lệ thẻ bị động tạm thời xuống 20%; HP quái dùng `BASE_HP_GLOBAL_MUL = 1`, Tinh anh ×3, Siêu cấp ×6, Boss ×1, thời gian `1,23^phút`, level `+4%/lv`.
- Mới: Bỏ `resetPromptScreen`, đổi thành "Reset tiến độ" đặt lại toàn bộ cài đặt, tiến độ màn, tàu và thành tựu về mặc định; menu chính hiện bài đang phát kèm tùy chọn lặp lại / theo trình tự; thẻ bị động tối đa 1 thẻ mỗi lần lên cấp (trừ khi thiếu bài); bỏ `BASE_HP_GLOBAL_MUL` và hệ số bậc Boss, Tinh anh ×2,5, Siêu cấp ×5, thời gian `(1,25 × ĐộKhóMàn)^phút`, level `4% × ĐộKhóMàn / lv`.
- Lý do: chủ dự án tinh chỉnh trải nghiệm menu/nhạc, kiểm soát nhịp xuất hiện thẻ bị động và cân bằng HP theo độ khó màn.

## 2026-12-04: Nhạc trận, hiển thị giảm hồi chiêu, công thức EXP/HP, Màn 2 ×1,5, Pháo Yểm Trợ 140px và hiệu ứng vùng đứng yên
- Cũ: Nhạc trận chịu chế độ phát tuần tự khi hết bài; menu thông số & Dev Mode hiện điểm hồi chiêu thô `X`; Màn 2 độ khó ×1,2; EXP có thành phần bậc hai `floor(k·(Lv−mốc)²)`; HP quái dùng thời gian `(1,2 + ĐộKhóMàn/25)^phút`, level `+(0,035 + ĐộKhóMàn/200)/lv`, độ khó trong trận `1 + 0,3 × số Boss × ĐộKhóMàn/2`; Pháo Yểm Trợ 176px; vùng lửa/khí độc phập phồng phóng to thu nhỏ liên tục; tài liệu giữ danh sách kỹ năng chưa dùng (W.I.P).
- Mới: Nhạc trận luôn lặp lại bài hiện tại và chỉ chuyển sang bài khác khi hạ Boss; Pause/Dev Mode hiển thị rõ `% giảm hồi chiêu` thực tế và nút Dev `+20% giảm hồi chiêu`; Màn 2 độ khó ×1,5; EXP tuyến tính theo 5 chặng; HP quái dùng thời gian `0,25×(0,9+ĐộKhóMàn/10)×phút + (1,11+ĐộKhóMàn/50)^phút`, level `+(0,03+ĐộKhóMàn/100)/lv`, độ khó trong trận `1 + 0,2 × số Boss`; Pháo Yểm Trợ 140px; vùng lửa/khí độc giữ nguyên kích cỡ, chỉ nhấp nháy sáng kèm làn khói/mây chuyển động nhẹ bên trong; loại bỏ mục kỹ năng chưa dùng khỏi tài liệu.
- Lý do: sửa lỗi chuyển nhạc ngoài ý muốn, tránh rối thông số thô `X`, giảm chóng mặt khi nhìn hiệu ứng vùng, cân bằng tiến trình và bảo mật danh sách ý tưởng chưa phát hành.

## 2026-12-04: Thành tựu Thư giãn, kho nhạc menu 1 nút Phát, nền Màn 2, quái Hình chữ nhật và bộ quái Màn 2
- Cũ: 11 thành tựu (chỉ tính trong trận); kho nhạc menu có 2 nút (`Nghe thử`, `Đặt làm nhạc menu`) kèm thanh bật nhạc ngẫu nhiên; Màn 2 dùng chung nền & bộ quái Màn 1; chỉ có 4 hình quái (`Tròn`, `Tam giác`, `Vuông`, `Máy bay giấy`).
- Mới: Thêm thành tựu thứ 12 (`relax_menu` "Thư giãn": ở menu 180s không vào trận); kho nhạc menu chỉ còn 1 nút `Phát` tự gắn lặp lại hoặc phát tuần tự theo Chế độ phát; Màn 2 dùng nền riêng (dải ánh sao trôi, hành tinh lưỡi liềm, tinh vân hổ phách–lam) và bộ quái riêng không có `Vuông`; thêm quái thứ 5 `Hình chữ nhật` (750 HP, tốc độ 3,5, dừng giữa map làm tường chắn, không va chạm/xuyên quái khác, xuất hiện ở Màn 2 từ phút 4).
- Lý do: mở rộng trải nghiệm nghe nhạc ở menu, tách bản sắc hình ảnh/nhịp quái giữa Màn 1 và Màn 2.

## 2026-12-31: Tỉ lệ thẻ nâng cấp 40/60 và trọng số theo cấp độ
- Cũ: Tỉ lệ 35% thẻ đã có / 65% thẻ mới; các thẻ trong pool nâng cấp (đã có) bốc đều nhau (`docs/DESIGN.md` §2 mục 7 cũ).
- Mới: Tỉ lệ 40% thẻ đã có / 60% thẻ mới; khi chọn thẻ nâng cấp, tính tổng cấp độ các kỹ năng/bị động hợp lệ trong pool nâng cấp và chia trọng số theo cấp độ hiện tại của từng thẻ (`cấp / tổng cấp`).
- Lý do: Chủ dự án điều chỉnh để người chơi dễ tập trung nâng cấp các kỹ năng đã đầu tư lên cấp cao hơn.

## 2026-12-31: Bộ đếm sát thương kỹ năng, EXP độ khó ẩn, Overlevel (+25), 6 Power-up & rework tài liệu
- Cũ: Không có bộ đếm sát thương từng kỹ năng; không có thưởng EXP theo độ khó màn; tạm khóa cấp ở `LEVEL_CAP_TEMP = 70` và chưa làm Overlevel; chỉ có 3 power-up (Hồi 30 HP, +40% Atk & −15% CD 10s, Bất tử 10s); trần `docs/DESIGN.md` 25 KB.
- Mới: Cộng tổng sát thương từng kỹ năng (gồm overkill) hiện ở Pause & Kết thúc trận; thêm biến ẩn EXP độ khó (`+10%` mỗi `+0,5` độ khó từ mốc 1,0, nhân tách biệt với `% hiệu suất EXP`); Max Level 100 + Overlevel +25 (Lv 101–125) với 6 bị động vượt cấp riêng biệt (≈ 1/4 hiệu quả làm tròn lên, Max Lv ×2); mở rộng 6 power-up (Hồi 30 HP, −40% CD, +50% Atk, +30% Crit/+60% ST Crit, +50% EXP, Bất tử — đều 10s); nâng trần `docs/DESIGN.md` lên 30 KB và dọn bỏ ghi chú lịch sử lỗi thời.
- Lý do: Hoàn thiện vòng lặp tiến trình dài, phản hồi sức mạnh kỹ năng rõ ràng và giữ tài liệu súc tích đúng trạng thái code.

## 2026-12-31: Khiên chặn đòn vẫn giết quái va chạm
- Cũ: Khi Khiên chặn đòn, `PlayerSystem.handleHit` trả `"ignored"` nên quái va chạm không tự chết (§2 mục 6 cũ).
- Mới: `PlayerSystem.handleHit` trả `"blocked"` khi Khiên chặn; `CollisionSystem.onPlayerHitEnemy` tiêu diệt quái va chạm cho cả `"damaged"` và `"blocked"` (né/bất tử vẫn không giết quái).
- Lý do: Chủ dự án yêu cầu Khiên hoạt động giống khi mất HP về việc xử lý quái va chạm.

## 2027-01-01: Quy ước giãn cách chuỗi mặc định 0,1s cho kỹ năng
- Cũ: Các kỹ năng/thuộc tính bắn chuỗi chưa ghi số giây trong `docs/SKILLS.md` đặt số lẻ riêng trong `src/config.ts` (Lửa Thiêu `52 ms`, Bụi Sao `110 ms`, Rải Bom `70 ms`, Mưa Tên Lửa `140 ms`, Xoá Sổ/Đoạ Thiên `85 ms`, Vệ Tinh `120 ms` / Đá Vũ Trụ `55 ms`).
- Mới: Quy ước giãn cách chuỗi mặc định toàn cục là **`0,1s` (`100 ms`)** cho mọi kỹ năng/thuộc tính bắn chuỗi không ghi khác; chỉ các ngoại lệ được ghi rõ trong `docs/SKILLS.md` mới dùng số riêng (Thiên Thể gốc `0,055s`, Sóng Từ Trường — Bung Toả `0,25s`, Tia Bí Ẩn — Tia Phân Rã `0,3s`).
- Lý do: Chủ dự án thống nhất quy tắc thiết kế chuỗi kỹ năng và giảm gần một nửa tần suất xung Lửa Thiêu để giữ FPS ổn định trên điện thoại.

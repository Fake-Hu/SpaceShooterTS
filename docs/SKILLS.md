# SKILLS: kỹ năng đang dùng (6 phép)

Chỉ đọc khi làm GĐ5 hoặc sửa kỹ năng. Dữ liệu đã cài nằm ở `src/data/skills.ts`; khi một kỹ năng đã cài đủ và test xong thì phần của nó ở đây chỉ còn ghi chú ⚠ cần giữ, phần còn lại xóa (git giữ bản cũ). Quyết định liên quan ở `docs/DESIGN.md` §2 (mục 4, 5, 20, 21, 22).

## 9. Kỹ năng đang dùng (6 phép). W.I.P: từ Pháo yểm trợ trở đi **không dùng**

**Quy ước đọc:**
- "Sát thương gốc" là bội số gốc (% Atk). "Sát thương +X%" cộng vào `damageBonus` của kỹ năng đó (§2 mục 4). "Sát thương xN" nhân vào bội số thực tế.
- **Mỗi "xN lần sát thương" trong một nâng cấp là một thừa số duy nhất**, không nhân dồn lũy thừa (§2 mục 22). Nếu nâng cấp ghi "×k với mỗi số lượng" thì thừa số = `1 + (k−1) × n`.
- "Số lượng +N" cộng vào số lượng. "Số lượng xN" nhân số lượng.
- "Kích cỡ", "Phạm vi nổ", "Thời lượng": cộng % vào hệ số riêng của thuộc tính đó rồi nhân vào giá trị gốc.
- `cdrRaw` dùng dạng phân số: "Hồi chiêu −X%" cộng X vào điểm hồi chiêu thô (−10% → `cdrRaw: 0.1`); "Hồi chiêu +X%" là X âm (+50% → `cdrRaw: -0.5`, làm chậm). "Hồi chiêu gốc ±Ns" và "Hồi chiêu +Ns": chỉnh thời gian gốc trực tiếp.
- Một số mô tả thuộc tính còn mơ hồ (đánh dấu ⚠). **Khi làm kỹ năng đó, hỏi người dùng trước khi code phần mơ hồ.**
- Kỹ năng thường tối đa Lv7 (chọn 1/3 thuộc tính ở Lv7). Ngoại lệ **Đạn Năng Lượng**: 2 mốc thuộc tính (Lv5 và Lv9).

### 9.1 Đạn Năng Lượng (tối đa Lv9, hai mốc thuộc tính)
- Gốc: sát thương **100%**, số lượng **1**, hồi chiêu gốc **0,5s**; bắn đạn thẳng về phía trước. (Là kỹ năng khởi đầu của mọi lần chơi.)

| Cấp | Nâng cấp |
|---|---|
| 2 | Số lượng +1 |
| 3 | Sát thương +20% |
| 4 | Hồi chiêu gốc −0.075s |
| 5 | **Chọn 1 thuộc tính** (bên dưới) |
| 6 | **Chọn 1 trong 2**: Số lượng +1 hoặc Sát thương +100% |
| 7 | **Chọn 1 trong 2**: Số lượng +1 hoặc Sát thương +100% |
| 8 | Hồi chiêu gốc −0.075s |
| 9 | **Chọn 1 thuộc tính** (bên dưới) |

Thuộc tính Lv5:
1. **Volfram**: đạn xuyên toàn bộ kẻ địch; Sát thương +80%, Kích cỡ +150%, Tốc độ bay +120%, Hồi chiêu +50%.
2. **Tiểu Liên**: Số lượng +2, Hồi chiêu −20%.
3. **Dò Đường**: Số lượng +1; nửa số đạn tự nhắm mục tiêu gần nhất.

Thuộc tính Lv9:
1. **Kíp Nổ**: đạn gây sát thương AoE khi va chạm; Sát thương +80%, Hồi chiêu +1.5s (cộng vào thời gian gốc).
2. **Đạn chùm**: bắn đạn ngẫu nhiên trong hình nón 85° phía trước; Số lượng x5, Sát thương +50%, Hồi chiêu +2.5s.
3. **Liên Thanh**: Hồi chiêu −50%.

> Ghi chú (đã chốt): Lv6 và Lv7 là các nâng cấp có hai tùy chọn, người chơi chọn 1 trong 2 mỗi lần lên cấp đó (§2 mục 20). Đây là cấp "chọn giữa hai lựa chọn", tách khỏi mốc thuộc tính Lv5 và Lv9.

### 9.2 Trợ thủ (Lv7)
- Gốc: sát thương **170%**, kích cỡ x1, số lượng **1**, hồi chiêu gốc **0,8s**. Cơ chế: sinh [số lượng] máy bay hỗ trợ, bắn 1 tia đạn về phía kẻ địch.

| Cấp | Nâng cấp |
|---|---|
| 2 | Sát thương +20%, Số lượng +1 |
| 3 | Sát thương +20%, Hồi chiêu −10% |
| 4 | Sát thương +20%, Số lượng +2 |
| 5 | Sát thương +20%, Hồi chiêu −10% |
| 6 | Sát thương +20%, Số lượng +2 |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Quân Đội**: mỗi Trợ thủ giảm hồi chiêu gốc của Trợ thủ 0.04s; Hồi chiêu −20%.
2. **Bầy Đàn**: Trợ thủ phóng thẳng vào mục tiêu; Sát thương **x2.5**.
3. **Hợp Thể**: hợp toàn bộ Trợ thủ thành 1 Trợ thủ duy nhất bắn ngẫu nhiên (hình nón 85°) tỏa ra phía trước, **+15 phát bắn mỗi Trợ thủ**; Hồi chiêu +500% (`cdrRaw = -5`, cooldown ×6).

### 9.3 Bom lửa (Lv7)
- Gốc: sát thương **210%**, phạm vi nổ x1, số lượng **1**, hồi chiêu gốc **1,5s**. Cơ chế: bắn đạn nổ về phía kẻ địch.

| Cấp | Nâng cấp |
|---|---|
| 2 | Số lượng +1 |
| 3 | Sát thương +50% |
| 4 | Phạm vi nổ +20%, Hồi chiêu −10% |
| 5 | Số lượng +1, Hồi chiêu −10% |
| 6 | Sát thương +50% |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Khí ăn mòn**: sau khi nổ để lại vùng khí độc tồn tại 3s, gây 100% sát thương Bom lửa mỗi giây (DoT); Sát thương −30%.
2. **Bom nhiệt hạch**: hợp bom lửa thành duy nhất; sát thương và phạm vi nổ nhân thừa số **`1 + 0,15 × n`** (n = tổng số lượng bom được hợp, một thừa số duy nhất, không lũy thừa, theo §2 mục 22; ví dụ 3 bom → ×1,45); Sát thương +80%. (Đã chốt với người dùng.)
3. **Pháo hoa**: bom tách thành 3 sau 0.2s (hình nón 40°); Sát thương −25%.

### 9.4 Hạt năng lượng (Lv7)
- Gốc: sát thương **225%**, kích cỡ x1, **thời lượng 0.2s** (hạt biến mất dần như đom đóm), số lượng **5**, hồi chiêu gốc **3,3s**. Cơ chế: bắn đạn về phía trước.

| Cấp | Nâng cấp |
|---|---|
| 2 | Sát thương +20%, Số lượng +3 |
| 3 | Sát thương +20%, Hồi chiêu −10% |
| 4 | Sát thương +20%, Số lượng +3 |
| 5 | Sát thương +20%, Hồi chiêu −10% |
| 6 | Sát thương +20%, Số lượng +4 |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Từ trường**: khi hết thời lượng, tất cả hạt quay về nhân vật; Số lượng +5, Tốc độ bay +40%.
2. **Pháo sáng**: tỏa mọi hướng cùng lúc và phát nổ gây **gấp đôi** sát thương khi hết thời gian tồn tại (phạm vi nổ x1); Sát thương +30%.
3. **Hạt tích điện**: hạt gây sát thương mỗi 0,3s; Thời lượng +0.5s, Kích cỡ +30%, Sát thương −25%.

### 9.5 Sốc Điện (Lv7)
- Gốc: sát thương **150%**, kích cỡ x1, số lượng **2**, hồi chiêu gốc **2s**. Cơ chế: bắn [số lượng] tia điện ngắn về phía kẻ địch, xuyên mọi kẻ địch.

| Cấp | Nâng cấp |
|---|---|
| 2 | Sát thương +20%, Số lượng +1 |
| 3 | Sát thương +20%, Hồi chiêu −10% |
| 4 | Sát thương +20%, Số lượng +2 |
| 5 | Sát thương +20%, Hồi chiêu −10% |
| 6 | Sát thương +20%, Số lượng +2 |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Điện cảm**: mỗi tia sau khi trúng mục tiêu đầu nảy chuỗi sang 1–3 kẻ địch lân cận; Sát thương +50%.
2. **Siêu dẫn**: phóng điện liên hoàn vào kẻ địch gần nhất; bỏ giới hạn chiều dài; Sát thương **x3**, Kích cỡ x2.
3. **Công suất lớn**: chiều dài x4, Sát thương **x1,75**, Hồi chiêu −15%.

### 9.6 Đạn bắn tỉa (Lv7)
- Gốc: sát thương **450%**, số lượng **1**, hồi chiêu **2s**. Cơ chế: lập tức đánh trúng [số lượng] kẻ địch gần nhất.

| Cấp | Nâng cấp |
|---|---|
| 2 | Sát thương +20%, Số lượng +1 |
| 3 | Sát thương +20%, Hồi chiêu −10% |
| 4 | Sát thương +20%, Số lượng +2 |
| 5 | Sát thương +20%, Hồi chiêu −10% |
| 6 | Sát thương +20%, Số lượng +2 |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Bụi sao**: bắn liên tục 1–3 lần mỗi đợt; Hồi chiêu −25%.
2. **Rải bom**: mở rộng diện rộng, bắn tuần tự tại các điểm ngẫu nhiên (hình nón 85°), phạm vi nổ x1; Sát thương +80%.
3. **Khai Phá**: phạm vi nổ x2.5; hợp toàn bộ đạn thành một, gây **nửa sát thương** cho địch ngoài tâm nổ; phạm vi nổ +20% mỗi số lượng; Sát thương **x5**; Hồi chiêu gốc +2s.

### 9.7 Các kỹ năng chưa dùng (W.I.P, không cài)
Pháo yểm trợ, Blizzard, Tsunami, Frost Nova, Incineration, Arcane Ray, Satellite, Electric Zone, Cyclone, Lava Zone, Flash Shock, và nhóm hỗ trợ (Overclock, Shield, Magic Circle...). Bảng chi tiết nằm trong file `Bảng Kĩ Năng Cơ Bản - Nhánh Nâng Cấp Chi Tiết.docx` của người dùng; khi nào người dùng nói hết W.I.P thì mới làm.

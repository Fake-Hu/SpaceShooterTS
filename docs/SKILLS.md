# SKILLS: kỹ năng đang dùng (8 phép)

Chỉ đọc khi làm GĐ5 hoặc sửa kỹ năng. Dữ liệu và hành vi của 8 kỹ năng đang dùng (`src/data/skills.ts`, `src/game/systems/skills/`, `GAME_CONFIG.SKILLS`). Quyết định liên quan ở `docs/DESIGN.md` §2 (mục 4, 5, 15, 20, 21, 22).

## 9. Kỹ năng đang dùng (8 phép). W.I.P: từ Blizzard trở đi **không dùng**

**Quy ước đọc:**
- "Sát thương gốc" là bội số gốc (% Atk). "Sát thương +X%" tách thành 2 biến cộng dồn riêng: nâng cấp (`upgradeDamageBonus`) và thuộc tính (`attrDamageBonus`), rồi nhân `(1 + upgradeDamageBonus) × (1 + attrDamageBonus)` (§2 mục 4). "Sát thương xN" nhân tiếp vào bội số thực tế.
- **Mỗi "xN lần sát thương" trong một nâng cấp là một thừa số duy nhất**, không nhân dồn lũy thừa (§2 mục 22). Nếu nâng cấp ghi "×k với mỗi số lượng" thì thừa số = `1 + (k−1) × n`.
- "Số lượng +N" cộng vào số lượng. "Số lượng xN" nhân số lượng.
- "Kích cỡ", "Phạm vi nổ", "Thời lượng": cộng % vào hệ số riêng của thuộc tính đó rồi nhân vào giá trị gốc.
- `cdrRaw` dùng dạng phân số cho giảm hồi chiêu ("Hồi chiêu −N%" cộng vào điểm hồi chiêu thô `X`, −10% → `cdrRaw: 0.1`, luôn ≥ 0 và qua soft lock). "Hồi chiêu +N%" (làm chậm) tách riêng vào `cooldownSlow` (+50% → `cooldownSlow: 0.5`), cộng dồn và nhân `(1 + tổng)` không qua soft lock (§2 mục 21). "Hồi chiêu gốc ±Ns": chỉnh thời gian gốc trực tiếp.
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
1. **Kíp Nổ**: đạn gây sát thương AoE khi va chạm; Sát thương +80%, Hồi chiêu gốc +1.5s.
2. **Đạn chùm**: bắn đạn ngẫu nhiên trong hình nón 85° phía trước; Số lượng x3, Sát thương +50%, Hồi chiêu gốc +2.5s.
3. **Liên Thanh**: Hồi chiêu −50%.

> Ghi chú (đã chốt): Lv6 và Lv7 là các nâng cấp có hai tùy chọn, người chơi chọn 1 trong 2 mỗi lần lên cấp đó (§2 mục 20). Đây là cấp "chọn giữa hai lựa chọn", tách khỏi mốc thuộc tính Lv5 và Lv9.

### 9.2 Trợ thủ (Lv7)
- Gốc: sát thương **170%**, kích cỡ x1, số lượng **1**, hồi chiêu gốc **0,8s**. Cơ chế: sinh [số lượng] máy bay hỗ trợ, bắn đạn to/sáng theo chuỗi ngắt nhịp **0,1s** mỗi phát (bắn hết chuỗi mới tính hồi chiêu).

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
2. **Bầy Đàn**: Trợ thủ lao theo chuỗi 0,1s vào mục tiêu trong bán kính Sốc Điện (520 px), không cần quay về tàu mới đánh tiếp, hết chuỗi mới tính hồi chiêu; Sát thương **x2.5**.
3. **Hợp Thể**: hợp toàn bộ Trợ thủ thành 1 Trợ thủ duy nhất bắn theo chuỗi 0,05s tỏa ngẫu nhiên (hình nón 85°) phía trước, **+7 phát bắn mỗi Trợ thủ**; Hồi chiêu +400% (`cooldownSlow = 4`, cooldown ×5).

### 9.3 Bom lửa (Lv7)
- Gốc: sát thương **250%**, phạm vi nổ x1, số lượng **1**, hồi chiêu gốc **1,5s**. Cơ chế: bắn đạn nổ về phía kẻ địch phía trước (hình nón 85°).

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
2. **Bom nhiệt hạch**: hợp bom lửa thành duy nhất; sát thương và phạm vi nổ nhân thừa số **`1 + 0,25 × n`** (n = tổng số lượng bom được hợp, một thừa số duy nhất, không lũy thừa; ví dụ 3 bom → ×1,75); Sát thương +80%. (Đã chốt với người dùng.)
3. **Pháo hoa**: bom tách thành 3 sau 0.2s (hình nón 40°); Sát thương −25%.

### 9.4 Hạt năng lượng (Lv7)
- Gốc: sát thương **225%**, kích cỡ x1, **thời lượng 0,75s** (màu vàng, xuyên kẻ địch — mỗi mục tiêu chịu sát thương 1 lần, mờ dần trong 0,1s khi biến mất), số lượng **5**, hồi chiêu gốc **3,3s**. Cơ chế: bắn theo chuỗi ngắt nhịp **0,1s** mỗi hạt về phía trước (hết chuỗi mới tính hồi chiêu).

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
2. **Pháo sáng**: tỏa góc 85° phía trước cùng lúc và phát nổ gây **gấp đôi** sát thương khi hết thời gian tồn tại (phạm vi nổ x1); Sát thương +30%.
3. **Hạt tích điện**: hạt gây sát thương mỗi 0,5s và giật điện một kẻ địch gần nhất trong lúc tồn tại; Thời lượng +2.5s, Kích cỡ +30%, Tốc độ bay −50%, Sát thương −25%.

### 9.5 Sốc Điện (Lv7)
- Gốc: sát thương **150%**, kích cỡ x1, độ dài gốc **520 px**, số lượng **2**, hồi chiêu gốc **2s**. Cơ chế: phóng tia sét răng cưa ra trong **0,2s** (thay vì xuất hiện tức thì), xuyên mọi kẻ địch (không giật lan khi chưa nâng cấp).

| Cấp | Nâng cấp |
|---|---|
| 2 | Sát thương +20%, Số lượng +1 |
| 3 | Sát thương +20%, Hồi chiêu −10% |
| 4 | Sát thương +20%, Số lượng +2 |
| 5 | Sát thương +20%, Hồi chiêu −10% |
| 6 | Sát thương +20%, Số lượng +2 |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Điện cảm**: mỗi tia sau khi trúng mục tiêu đầu nảy chuỗi sang 1–3 kẻ địch lân cận (mỗi tia chuỗi cũng phóng ra trong 0,2s); Sát thương +50%.
2. **Siêu dẫn**: khóa cố định vị trí mục tiêu lúc kích hoạt và giáng tia sét liên tiếp theo chuỗi (0,1s) xuyên qua mọi kẻ địch hết màn hình (giữ nguyên hình ảnh xuất hiện tức thì, không giật lan); răng cưa to rõ; Sát thương **x3**, Kích cỡ x2, Hồi chiêu +40% (`cooldownSlow = 0.4`).
3. **Công suất lớn**: mỗi dòng điện có **50% tỉ lệ gây x2 lần sát thương** (tính tỉ lệ riêng theo từng dòng), Hồi chiêu −15%.

### 9.6 Đạn bắn tỉa (Lv7)
- Gốc: sát thương **450%**, số lượng **1**, hồi chiêu **2s**. Cơ chế: lập tức đánh trúng tối đa **[số lượng]** kẻ địch gần nhất, chỉ bắn 1 đòn cho mỗi kẻ địch (không bắn dồn đòn lên cùng một kẻ địch).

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

### 9.7 Pháo yểm trợ (Lv7)
- Gốc: sát thương **450%**, phạm vi nổ **176px × sizeMul** (đã giảm 20% từ mức cũ 220px), số lượng **1**, hồi chiêu gốc **4,5s**. Cơ chế: nhắm mục tiêu ngẫu nhiên trên màn hình, khóa hồng tâm **0,5s** rồi gọi tên lửa từ không gian giáng thẳng xuống nổ AoE.

| Cấp | Nâng cấp |
|---|---|
| 2 | Số lượng +1 |
| 3 | Sát thương +50% |
| 4 | Kích cỡ +20% |
| 5 | Số lượng +1, Hồi chiêu −15% |
| 6 | Sát thương +50% |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Pháo Thần Tốc**: Tên lửa rơi đến ngay lập tức (bỏ khóa 0,5s) và để lại vùng lửa 3s gây 25% sát thương Pháo Yểm Trợ mỗi giây.
2. **Mưa Tên Lửa**: Phóng tên lửa liên hoàn theo chuỗi xuống các mục tiêu; Số lượng ×3, Sát thương −25%, Kích cỡ −25%.
3. **Bom Nalpal**: Hợp nhất toàn bộ thành 1 tên lửa; Kích cỡ +50%, sát thương nhân tuyến tính `1 + 0,5 × số lượng Pháo Yểm Trợ`, Hồi chiêu +100% (`cooldownSlow = 1`).

### 9.8 Ánh Chớp (Lv7)
- Gốc: sát thương **550%**, chiều rộng gốc **290px** (Kích cỡ chỉ tăng/giảm chiều rộng), số lượng **1**, hồi chiêu gốc **10s**. Cơ chế: quét nhanh một tia sáng trắng sắc nét trong **0,2s** kèm vầng sáng mượt mờ dần theo khoảng cách và các tia lóe sáng rải dọc đường quét từ dưới lên toàn bộ màn hình, gây sát thương AoE.

| Cấp | Nâng cấp |
|---|---|
| 2 | Kích cỡ +15% |
| 3 | Sát thương +50% |
| 4 | Hồi chiêu −30% |
| 5 | Kích cỡ +15% |
| 6 | Sát thương +50% |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Chân Trời**: Tia trung tâm rộng **1/5 bề rộng dải sáng** gây **×8** sát thương; Kích cỡ +30%; các chớp sao 4 cánh lóe dọc theo đường bay.
2. **Xoá Sổ**: Phóng liên tiếp nhiều đường ánh sáng màu vàng nhạt tỏa sáng từ các hướng ngẫu nhiên; Số lượng +5, Hồi chiêu +85% (`cooldownSlow = 0.85`), Kích cỡ −15%.
3. **Đoạ Thiên**: Độ dài giảm còn **550px**; khóa một kẻ địch ngẫu nhiên và chém lõi đen viền trắng từ hướng ngẫu nhiên; Số lượng **+1 mỗi lần dùng** (đặt lại sau 4 lần sử dụng `[+0,+1,+2,+3]`); Hồi chiêu −40%, Sát thương +25%, Kích cỡ −50%.

### 9.9 Các kỹ năng chưa dùng (W.I.P, không cài)
Blizzard, Tsunami, Frost Nova, Incineration, Arcane Ray, Satellite, Electric Zone, Cyclone, Lava Zone, và nhóm hỗ trợ (Overclock, Shield, Magic Circle...). Bảng chi tiết nằm trong file `Bảng Kĩ Năng Cơ Bản - Nhánh Nâng Cấp Chi Tiết.docx` của người dùng; khi nào người dùng nói hết W.I.P thì mới làm.

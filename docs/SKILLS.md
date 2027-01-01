# SKILLS: kỹ năng đang dùng (18 phép)

Chỉ đọc khi làm GĐ5 hoặc sửa kỹ năng. Dữ liệu và hành vi của 18 kỹ năng đang dùng (`src/data/skills.ts`, `src/game/systems/skills/`, `GAME_CONFIG.SKILLS`). Quyết định liên quan ở `docs/DESIGN.md` §2 (mục 4, 5, 15, 20, 21, 22).

## 9. Kỹ năng đang dùng (18 phép)

**Quy ước đọc:**
- "Sát thương gốc" là bội số gốc (% Atk). "Sát thương +X%" tách thành 2 biến cộng dồn riêng: nâng cấp (`upgradeDamageBonus`) và thuộc tính (`attrDamageBonus`), rồi nhân `(1 + upgradeDamageBonus) × (1 + attrDamageBonus)` (§2 mục 4). "Sát thương xN" nhân tiếp vào bội số thực tế.
- **Mỗi "xN lần sát thương" trong một nâng cấp là một thừa số duy nhất**, không nhân dồn lũy thừa (§2 mục 22). Mọi tăng trưởng theo số lượng / số lần đều là **tuyến tính** (`1 + (k−1) × n`), trừ khi chỉ rõ là lũy thừa.
- **Boss miễn nhiễm mọi hiệu ứng khống chế** (bất động, làm chậm); mô tả chiêu thức trong game không cần ghi lại ngoại lệ Boss.
- "Số lượng +N" cộng vào số lượng. "Số lượng xN" nhân số lượng.
- "Kích cỡ", "Phạm vi nổ", "Thời lượng": cộng % vào hệ số riêng của thuộc tính đó rồi nhân vào giá trị gốc.
- `cdrRaw` dùng dạng phân số cho giảm hồi chiêu ("Hồi chiêu −N%" cộng vào điểm hồi chiêu thô `X`, −10% → `cdrRaw: 0.1`, luôn ≥ 0 và qua soft lock). "Hồi chiêu +N%" (làm chậm) tách riêng vào `cooldownSlow` (+50% → `cooldownSlow: 0.5`), cộng dồn và nhân `(1 + tổng)` không qua soft lock (§2 mục 21). "Hồi chiêu gốc ±Ns": chỉnh thời gian gốc trực tiếp.
- **Giãn cách chuỗi mặc định là `0,1s` (`100 ms`)**: mọi kỹ năng hoặc thuộc tính bắn/thi triển nhiều đòn nối tiếp theo chuỗi (hết chuỗi mới bắt đầu tính hồi chiêu) đều dùng giãn cách chuỗi gốc **`0,1s`**, trừ khi mục kỹ năng/thuộc tính đó ghi rõ con số khác. Các dòng "Giãn cách chuỗi ×N" nhân trực tiếp vào giãn cách chuỗi gốc của kỹ năng đó.
- Một số mô tả thuộc tính rẽ nhánh theo hiệu ứng riêng.
- Kỹ năng thường tối đa Lv7 (chọn 1/3 thuộc tính ở Lv7). Ngoại lệ **Đạn Năng Lượng**: 2 mốc thuộc tính (Lv5 và Lv9).

### 9.1 Đạn Năng Lượng (tối đa Lv9, hai mốc thuộc tính)
- Gốc: sát thương **100%**, số lượng **1**, hồi chiêu gốc **0,5s**; bắn đạn thẳng về phía trước. (Kỹ năng khởi đầu của chiến cơ Xung Kích.)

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
2. **Bầy Đàn**: Trợ thủ lao theo chuỗi 0,1s vào mục tiêu trong bán kính 520 px, không cần quay về tàu mới đánh tiếp, hết chuỗi mới tính hồi chiêu; Sát thương **x2.5**.
3. **Hợp Thể**: hợp toàn bộ Trợ thủ thành 1 Trợ thủ duy nhất bắn theo chuỗi gốc 0,1s tỏa ngẫu nhiên (hình nón 85°) phía trước, **+8 phát bắn mỗi Trợ thủ**; Hồi chiêu +400% (`cooldownSlow = 4`, cooldown ×5).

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
1. **Khí ăn mòn**: sau khi nổ để lại vùng khí độc tồn tại 3s, gây 90% sát thương Bom lửa mỗi giây (DoT); Sát thương −30%.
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
3. **Hạt tích điện**: hạt gây sát thương mỗi 0,4s và giật điện một kẻ địch gần nhất trong lúc tồn tại; Thời lượng +2s, Kích cỡ +30%, Tốc độ bay −40%, Sát thương −25%.

### 9.5 Sốc Điện (Lv7)
- Gốc: sát thương **150%**, kích cỡ x1, độ dài gốc **520 px**, số lượng **2**, hồi chiêu gốc **2s**. Cơ chế: phóng tia sét răng cưa ra trong **0,2s**, xuyên mọi kẻ địch (không giật lan khi chưa nâng cấp).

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
2. **Siêu dẫn**: khóa cố định vị trí mục tiêu lúc kích hoạt và giáng tia sét liên tiếp theo chuỗi (0,1s) xuyên qua mọi kẻ địch hết màn hình (xuất hiện tức thì, không giật lan); răng cưa to rõ; Sát thương **x3**, Kích cỡ x2, Hồi chiêu +40% (`cooldownSlow = 0.4`).
3. **Công suất lớn**: mỗi dòng điện có **50% tỉ lệ gây x2 lần sát thương** (tính tỉ lệ riêng theo từng dòng), Hồi chiêu −25%.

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
2. **Rải bom**: mở rộng diện rộng, bắn tuần tự tại các điểm ngẫu nhiên (hình nón 85°), phạm vi nổ ×1,25; Sát thương +80%.
3. **Khai Phá**: phạm vi nổ x2.5; hợp toàn bộ đạn thành một, gây **nửa sát thương** cho địch ngoài tâm nổ; phạm vi nổ +20% mỗi số lượng; Sát thương **x5**; Hồi chiêu gốc +2s.

### 9.7 Pháo yểm trợ (Lv7)
- Gốc: sát thương **450%**, phạm vi nổ **140px × sizeMul**, số lượng **1**, hồi chiêu gốc **4,5s**. Cơ chế: nhắm mục tiêu ngẫu nhiên trên màn hình, khóa hồng tâm **0,5s** rồi gọi tên lửa từ không gian giáng thẳng xuống nổ AoE.

| Cấp | Nâng cấp |
|---|---|
| 2 | Số lượng +1 |
| 3 | Sát thương +50% |
| 4 | Kích cỡ +20% |
| 5 | Số lượng +1, Hồi chiêu −15% |
| 6 | Sát thương +50% |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Pháo Thần Tốc**: Tên lửa rơi đến ngay lập tức (bỏ khóa) và để lại vùng lửa 3s gây 25% sát thương Pháo Yểm Trợ mỗi giây.
2. **Mưa Tên Lửa**: Phóng tên lửa liên hoàn theo chuỗi; Số lượng ×3, Sát thương −25%, Kích cỡ −25%.
3. **Bom Nalpal**: Hợp nhất toàn bộ thành 1 tên lửa; Kích cỡ +60%, sát thương nhân tuyến tính `1 + 0,5 × số lượng Pháo Yểm Trợ`, Hồi chiêu +100% (`cooldownSlow = 1`).

### 9.8 Ánh Chớp (Lv7)
- Gốc: sát thương **580%**, chiều rộng gốc **310px** (Kích cỡ chỉ tăng/giảm chiều rộng), số lượng **1**, hồi chiêu gốc **10s**. Hiệu ứng hình ảnh (mọi thuộc tính): tia sáng xoẹt qua trong **0,4s**, không biến mất đột ngột mà để lại các tàn nét đứt đoạn ở đuôi vệt sáng mờ dần.

| Cấp | Nâng cấp |
|---|---|
| 2 | Kích cỡ +15% |
| 3 | Sát thương +50% |
| 4 | Hồi chiêu −30% |
| 5 | Kích cỡ +15% |
| 6 | Sát thương +50% |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Chân Trời**: Tia trung tâm rộng **1/5 bề rộng dải sáng** gây **×9** sát thương; Kích cỡ +30%.
2. **Xoá Sổ**: Phóng liên tiếp các tia sáng từ hướng ngẫu nhiên; Số lượng +7, Kích cỡ +10%, Hồi chiêu +100% (`cooldownSlow = 1`).
3. **Đoạ Thiên**: Độ dài **620px**; khóa kẻ địch ngẫu nhiên và chém từ hướng ngẫu nhiên; Số lượng **+1 mỗi lần dùng** (đặt lại sau 4 lần sử dụng `[+0,+1,+2,+3]`); Hồi chiêu −40%, Sát thương +25%, Kích cỡ −50%.

### 9.9 Thiên Thể (Lv7)
- Gốc: sát thương **200%**, phạm vi nổ **×0,8** (88 px), số lượng **20**, giãn cách chuỗi gốc **0,055s**, hồi chiêu gốc **6s**. Cơ chế: gọi mưa thiên thể rơi xuống điểm ngẫu nhiên dưới dạng vệt rơi thanh mảnh như giọt mưa phát sáng (không vẽ dấu sắp rơi), khi chạm đích tạo hiệu ứng thiên văn mềm mại (0 vòng tròn cứng, 0 đa giác thô): loang tinh vân + lóe tinh quang + bụi sao (Thường), hoa sương băng (Tinh Thể), hoa ánh sáng chuyển sắc kiểu Cyrene HSR + cánh hoa (Mưa Kí Ức), vệt sao kéo dài + tinh vân hổ phách (Lệ Tàn).

| Cấp | Nâng cấp |
|---|---|
| 2 | Số lượng +7 |
| 3 | Sát thương +50% |
| 4 | Hồi chiêu −20% |
| 5 | Số lượng +7 |
| 6 | Sát thương +50% |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Tinh Thể**: Làm bất động mục tiêu 1s khi trúng đòn; Số lượng +30%, Phạm vi nổ +20%.
2. **Mưa Kí Ức**: Tốc độ rơi chậm một nửa (0,5s); Sát thương **×2,5**, Phạm vi nổ **×1,3**, Hồi chiêu −60%, Số lượng −50%, Giãn cách chuỗi ×2,5 (bảng màu hồng cánh hoa – lam băng – tím oải hương kiểu Cyrene HSR).
3. **Lệ Tàn**: Rơi **5 mảnh** mỗi đợt, mỗi đợt tiếp **+20% Phạm vi nổ và Sát thương** (tuyến tính); Hồi chiêu +20% (`cooldownSlow = 0.2`), Giãn cách chuỗi ×3.

### 9.10 Sóng Nhiệt (Lv7)
- Gốc: sát thương **200%**, kích cỡ ×1, số lượng **8**, hồi chiêu gốc **9s**. Cơ chế: phóng nối tiếp các đợt sóng nhiệt (giãn cách chuỗi thường **0,1s**) chạy chéo từ mép phải (cao hơn 1/3 đáy) sang mép trái (thấp xuống ~1/3 đỉnh) trong vùng chéo ẩn `(1.0, 0.44) → (0.0, 0.16)` và `(1.0, 0.80) → (0.0, 0.52)` (không vẽ đường biên); hitbox xoay trùng góc đường chéo, mỗi sóng trúng tối đa 1 lần/mục tiêu.

| Cấp | Nâng cấp |
|---|---|
| 2 | Số lượng +3 |
| 3 | Sát thương +50% |
| 4 | Hồi chiêu −25% |
| 5 | Số lượng +3 |
| 6 | Sát thương +50% |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Hàn Băng**: Tạo một dải khí lạnh **3,5s** giảm **25%** tốc độ di chuyển của địch nơi sóng quét qua (xuất hiện mượt theo sóng đầu); Sát thương −20%.
2. **Bức Xạ Nhiệt**: Mỗi đợt sinh số lượng ngẫu nhiên **100%–200%**; Hồi chiêu −65%, Số lượng −50%, Giãn cách chuỗi ×2.
3. **Gió Mặt Trời**: Hợp nhất thành 1 sóng (có thể vượt ngoài 2 biên), Kích cỡ **×2**, sát thương nhân tuyến tính `1 + 0,4 × số lượng`; Sát thương +50%, Hồi chiêu +25% (`cooldownSlow = 0.25`).

### 9.11 Lửa Thiêu (Lv7)
- Gốc: sát thương **90%**, kích cỡ ×1, số lượng **15**, giãn cách chuỗi **0,1s**, hồi chiêu gốc **4,5s**. Cơ chế: phun lửa hình nón về phía trước (bán kính gốc **360 px**), luồng lưỡi lửa răng cưa sắc nét 4 tầng màu nằm dưới quái/tàu (`depth 3.72 → 3.80`).

| Cấp | Nâng cấp |
|---|---|
| 2 | Số lượng +5 |
| 3 | Sát thương +50% |
| 4 | Kích cỡ +15% |
| 5 | Số lượng +5 |
| 6 | Sát thương +50% |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Hoả Diệm**: Sát thương và kích thước tăng tuyến tính **+3%** với mỗi số lượng được tung ra trong cùng 1 đợt (đặt lại ở đợt kế tiếp); Sát thương +35%.
2. **Khí Đốt**: Tạo thêm hai cột lửa phụ nhỏ gây **60%** sát thương chính; Phạm vi +30%, Sát thương +20%, Chiều rộng −35%, Số lượng −30%.
3. **Cuồng Lửa**: Số lượng cố định **10**, mỗi số lượng vượt quá tăng tuyến tính kích cỡ **+10%**; Sát thương **×2,5**, Hồi chiêu +100% (`cooldownSlow = 1`).

### 9.12 Tia Bí Ẩn (Lv7)
- Gốc: sát thương **55%**, giãn cách sát thương **0,125s**, kích cỡ ×1, thời lượng **1s**, hồi chiêu gốc **3,5s**. Cơ chế: bắn tia laser về phía trước gây sát thương định kỳ, xuyên qua mọi thứ.

| Cấp | Nâng cấp |
|---|---|
| 2 | Thời lượng +25% |
| 3 | Sát thương +50% |
| 4 | Hồi chiêu −30% |
| 5 | Thời lượng +25% |
| 6 | Sát thương +50% |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Phản Quang**: Khóa hướng kẻ địch gần nhất lúc bắt đầu bắn, bám theo tàu và cập nhật nảy bật tối đa **2 lần** khi chạm rìa màn hình; Sát thương +50%.
2. **Quét Laser**: Xoay quét phía trước 1 lượt (hình nón **85°**) trong suốt thời gian tồn tại (đảo chiều giữa các lần dùng); Giãn cách sát thương −50%, Sát thương −25%.
3. **Tia Phân Rã**: Tia không cố định ở tàu và tạo ra theo chuỗi **0,3s**; Số lượng +4, Hồi chiêu +200% (`cooldownSlow = 2`).

### 9.13 Vệ Tinh (Lv7)
- Gốc: sát thương **180%**, kích cỡ ×1, số lượng **1**, hồi chiêu gốc **6s**, tốc độ gốc **220 px/s**. Cơ chế: triệu hồi quả cầu bay ngang trong **1/3 phía trên** màn hình, xuyên kẻ địch (mỗi quả cầu gây sát thương 1 lần mỗi kẻ địch).

| Cấp | Nâng cấp |
|---|---|
| 2–6 | Sát thương +20%, Số lượng +1 (mỗi cấp) |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Phản Trọng Lực**: Vệ tinh bay lặp (wrap cùng chiều, reset mục tiêu đã trúng) tổng cộng **3 lượt**; Hồi chiêu +35% (`cooldownSlow = 0.35`), Sát thương −25%.
2. **Đá Vũ Trụ**: Không còn xuyên thấu, tất cả vệ tinh bay cùng một hướng; Số lượng ×3, Kích cỡ −60%.
3. **Tân Tinh**: Hợp nhất toàn bộ vệ tinh thành **1 khối cầu duy nhất** gây sát thương mỗi **0,3s**; Sát thương và Kích cỡ nhân tuyến tính `1 + 0,8 × số lượng`; Tốc độ −30%, Hồi chiêu +100% (`cooldownSlow = 1`).

### 9.14 Vùng Điện Từ (Lv7)
- Gốc: sát thương **65%**, giãn cách sát thương **0,15s**, kích cỡ ×1 (**174 px**), hồi chiêu gốc **0s** (luôn bật quanh tàu). Cơ chế: tạo một vòng điện cố định quanh tàu.

| Cấp | Nâng cấp |
|---|---|
| 2 | Kích cỡ +15% |
| 3 | Sát thương +50% |
| 4 | Kích cỡ +15% |
| 5 | Kích cỡ +15% |
| 6 | Sát thương +50% |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Sóng Cao Áp**: Vùng điện từ kích hoạt định kỳ **3s**, hồi chiêu **2s** (qua CDR); Sát thương ×2,5, Kích cỡ +35%.
2. **EMP**: Làm choáng (bất động) kẻ địch **0,5s** sau mỗi **6 lần** nhận sát thương; Giãn cách sát thương −15%.
3. **Nhà Vua**: Vùng điện từ chỉ gây sát thương **1 lần duy nhất** suốt đời mỗi kẻ địch; Sát thương ×10, Kích cỡ +20%.

### 9.15 Sóng Từ Trường (Lv7)
- Gốc: sát thương **420%**, phạm vi nổ **×1** (**206 px**), hồi chiêu gốc **5,5s**. Cơ chế: tạo ra vụ nổ sóng từ trường quanh tàu.

| Cấp | Nâng cấp |
|---|---|
| 2 | Kích cỡ +15% |
| 3 | Sát thương +50% |
| 4 | Hồi chiêu −25% |
| 5 | Kích cỡ +20% |
| 6 | Sát thương +50% |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Vụ Nổ Băng**: Đóng băng kẻ địch trúng đòn **1,5s**.
2. **Bung Toả**: Sóng Từ Trường nổ **3 lần** liên tiếp (giãn cách chuỗi **0,25s**), Sát thương và kích cỡ tăng tuyến tính **+50%** mỗi vụ nổ (`×1 → ×1,5 → ×2`); Kích thước −25%, Hồi chiêu ×2 (`cooldownSlow = 1`).
3. **Trái Cực**: Đẩy lùi kẻ địch trúng vụ nổ ra một khoảng nhỏ (~85 px); Sát thương −20%.

### 9.16 Hố Không Gian (Lv7)
- Gốc: sát thương **170%**, giãn cách sát thương **0,25s**, kích cỡ **×1** (**95 px**), thời lượng **6s**, số lượng **1**, hồi chiêu gốc **5s**. Cơ chế: triệu hồi hố không gian tại vị trí kẻ địch (kẹp lề để không khuất viền màn hình, **không đè lên nhau**), gây sát thương định kỳ cho kẻ địch bên trong.

| Cấp | Nâng cấp |
|---|---|
| 2 | Số lượng +1 |
| 3 | Sát thương +50% |
| 4 | Kích cỡ +20% |
| 5 | Số lượng +1 |
| 6 | Sát thương +50% |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Sụp Đổ**: Mỗi giây tồn tại của Hố Không Gian **+20%** sát thương (tuyến tính).
2. **Nuốt Chửng**: Giảm **25%** tốc độ cho kẻ địch ở trong vùng; Kích cỡ +15%.
3. **Nứt Vỡ**: Hợp nhất các Hố Không Gian thành duy nhất; Kích cỡ +30% mỗi Số lượng (`1 + 0,3 × n`), Sát thương **×2**, Hồi chiêu ×2 (`cooldownSlow = 1`).

### 9.17 Ép Xung (Lv6)
- Gốc: chỉ số tăng **+20%** (`% tăng sát thương` thô), thời lượng **5s**, hồi chiêu gốc **20s** (bắt đầu tính sau khi hết thời lượng buff).

| Cấp | Nâng cấp |
|---|---|
| 2–5 | Chỉ số tăng +4%, Thời lượng +15% (mỗi cấp) |
| 6 | **Chọn 1 thuộc tính** |

Thuộc tính Lv6:
1. **Thuật Toán**: Giảm hồi chiêu chung **15%** khi Ép Xung đang hoạt động; Hồi chiêu −15%.
2. **Bùng Nổ Ngắn**: Tăng tấn công **40%** khi Ép Xung đang hoạt động; Hồi chiêu −60%, Thời lượng −50% (`durationBonus = −0,5`).
3. **Quá Nhiệt**: **×2** Chỉ số tăng; Hồi chiêu +40% (`cooldownSlow = 0.4`).

### 9.18 Khiên (Lv5)
- Gốc: hồi chiêu gốc **45s**. Cơ chế: chặn 100% sát thương của 1 đòn đánh (xét Né trước → không né được mới trừ lớp Khiên; vỡ khiên thường cho 0,6s bất tử, quái va chạm bị Khiên chặn vẫn tự chết như khi mất HP).

| Cấp | Nâng cấp |
|---|---|
| 2–4 | Hồi chiêu −10% (mỗi cấp) |
| 5 | **Chọn 1 thuộc tính** |

Thuộc tính Lv5:
1. **Rào Cản**: Khi khiên vỡ, nhận **4s** bất tử; Hồi chiêu −10%.
2. **Tái Tạo**: Số lớp khiên +1, số lớp mỗi lần tái tạo +1; Hồi chiêu +35% (`cooldownSlow = 0.35`).
3. **Đa Tầng**: Tăng số lớp khiên tối đa có thể tích trữ thêm **+2** lớp.


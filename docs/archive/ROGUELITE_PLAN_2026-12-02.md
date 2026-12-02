# ROGUELITE_PLAN: Kế hoạch chuyển SpaceShooterTS sang Roguelite

> **Dành cho mọi phiên Claude/Antigravity.** Đọc theo thứ tự: `claude-game-instructions.md` (quy tắc làm việc) → `AGENTS.md` (kiến trúc, Handoff Log) → **file này** (đặc tả và lộ trình). Nếu mâu thuẫn: `AGENTS.md` thắng về quy ước code; file này thắng về thiết kế game.
>
> **Cách dùng:** mỗi phiên chỉ làm **một giai đoạn (GĐ)** hoặc một phần của nó. Làm xong thì tick `[x]` ở mục *Trạng thái* (§12), ghi một dòng vào *Handoff Log* trong `AGENTS.md` (đánh dấu `untested` nếu người dùng chưa test), và nếu đổi kiến trúc thì cập nhật `README.md` + `AGENTS.md`.
>
> Nguồn gốc: người dùng (Trần Huy Hoàng) viết GDD và bảng kỹ năng dạng W.I.P; các quyết định ở §2 đã được người dùng chốt trong phiên lập kế hoạch ngày 2026-12-01.

---

## 1. Định hướng

- Thể loại: **Shoot 'em up dọc kết hợp Roguelite sinh tồn** (720×1280), phong cách Neon Vector (glow/bloom, particle mảnh vỡ), lấy cảm hứng Nova Drift.
- Vòng lặp: di chuyển bắn các khối hình học → nhặt hạt EXP → lên cấp thì **dừng game** chọn 1/3 thẻ → sống sót qua các mốc thời gian và hạ **Boss Wave**.
- **Thay hẳn** lõi cũ (wave theo điểm, power-up cũ, tim máu, khiên, đạn theo `weaponLevel`). Người chơi bắt đầu với **Đạn Năng Lượng Lv1**.
- Tiêu chí thiết kế: game **lạm phát sức mạnh rất nhanh** (kiểu Gacha), nên mọi con số cân bằng phải nằm ở `config.ts` để chỉnh sau.

## 2. Các quyết định đã chốt (không tự đổi, hỏi người dùng nếu cần đổi)

| # | Quyết định |
|---|---|
| 1 | Thay hẳn lõi cũ bằng lõi roguelite. |
| 2 | **Bỏ**: bảng xếp hạng, chọn tàu (sẽ thêm lại sau), hệ thống điểm số (kể cả điểm cao nhất), selector độ khó Dễ/Thường/Khó. **Giữ**: thành tựu (xem §10). Không đổi tên key `localStorage` đã có; chỉ ngừng dùng. |
| 3 | Người chơi bắt đầu với Đạn Năng Lượng Lv1. Không giới hạn số kỹ năng cầm cùng lúc. |
| 4 | "%sát thương" trong nâng cấp kỹ năng **cộng dồn vào một biến riêng** (`damageBonus`), rồi nhân lại một lần: `Bội số gốc × (1 + damageBonus)`. Các dòng "xN lần" **nhân vào Bội số thực tế** theo công thức tổng quát (§4). |
| 5 | Hồi chiêu: mỗi kỹ năng có **điểm hồi chiêu thô X riêng** (nâng cấp của nó + nguồn chung), rồi qua soft lock (§5). Dòng kiểu "Hồi chiêu gốc −0.075s" hoặc "Hồi chiêu +1.5s" là chỉnh trực tiếp thời gian gốc, không qua X. |
| 6 | Va chạm: quái chỉ **tự chết nếu thực sự gây sát thương** cho người chơi (né/bất tử/bị chặn thì không chết). |
| 7 | Thẻ kỹ năng mỗi lần lên cấp: 3 thẻ ngẫu nhiên, **không trùng trong 3 lựa chọn**; mỗi lựa chọn 50% là thẻ **đã có** (nâng cấp) và 50% là thẻ **mới**. |
| 8 | Cấp tối đa thật: **100**. **Tạm thời cap ở Lv 35** (hằng số `LEVEL_CAP_TEMP` trong `config.ts`) cho đến khi toàn bộ kỹ năng hoàn thiện. |
| 9 | Khi một kỹ năng đủ cấp mở thuộc tính, thẻ của nó **nổi bật** trong 3 thẻ; khi chọn sẽ chuyển sang **pool chọn thuộc tính riêng** (3 lựa chọn). |
| 10 | Mốc Boss Wave giả sử màn 10 phút: **phút 4, 7, 10**. Thắng khi diệt Boss phút 10 → màn **Chiến thắng**. Màn kết thúc (thắng/thua) hiển thị: thời gian sống sót, cấp, số quái hạ, danh sách kỹ năng. |
| 11 | Màn chơi **tự đặt hệ số độ khó**; không có selector độ khó. |
| 12 | Base HP: **Tròn 200, Tam giác 160, Vuông 130, Máy bay giấy 100**, rồi nhân `BASE_HP_GLOBAL_MUL = 2` (quái đang quá dễ chết). Người chơi sẽ cân bằng sau. |
| 13 | Endless Mode, Overlevel (Lv100+), hệ thống Chúc phúc, Di vật: làm **sau cùng**, khi hệ thống kỹ năng không còn W.I.P. |
| 14 | Hạt năng lượng: **thời lượng 0.2s**, biến mất dần trên đường bay như đom đóm. |
| 15 | Sốc Điện hồi chiêu gốc = 2s. Phạm vi kỹ năng đang dùng: chỉ 6 phép (§9). **Từ Pháo yểm trợ trở đi là W.I.P, không dùng, không cài.** |
| 16 | Số lượng kỹ năng thật có thể thay đổi (W.I.P): thiết kế `data/skills.ts` để thêm kỹ năng mới không phải sửa lõi. |
| 17 | Có **Dev Mode** bật trong Cài đặt (xem §11). |
| 18 | Power-up cũ bỏ; có 3 power-up mới, **xuất hiện hiếm** (§8). |
| 19 | Menu tạm dừng ghi **tất cả chỉ số** và có mục xem **đã nâng cấp gì**. |
| 20 | **Đạn Năng Lượng Lv6 và Lv7** mỗi cấp là **chọn 1 trong 2**: "Số lượng +1" hoặc "Sát thương +100%" (không nhận cả hai). |
| 21 | Thuộc tính ghi "Hồi chiêu +X%" (làm chậm) = **X âm** trong điểm hồi chiêu thô, không qua soft lock. |
| 22 | **Mỗi "xN lần sát thương" trong một nâng cấp chỉ là MỘT thừa số duy nhất** trong Bội số thực tế, không nhân dồn lũy thừa. Với dạng "×1,15 mỗi số lượng" (Bom nhiệt hạch) thì thừa số = `1 + 0,15 × n` (tuyến tính), không phải `1,15^n`. Áp dụng cho mọi nâng cấp có "x lần sát thương". |
| 23 | **Font chữ** (thay quyết định cũ Bebas Neue/ExcelsiorSans/Mikodacs, chủ dự án đổi 2026-12-01 để theo phong cách Honkai Star Rail): **D-DIN** (Regular, Bold, Condensed Bold) **chỉ cho số** (số sát thương, HP trên khối, HP/chỉ số trong HUD); **Barlow** (Medium, SemiBold, Bold) cho mọi chữ còn lại, vì D-DIN không có dấu tiếng Việt (xem §11b). Cả hai giấy phép OFL, file ở `public/fonts/`. |
| 24 | **Thêm bước "Juice" (cảm giác đã tay)**, chia hai đợt: **Juice-1 sau GĐ2c** (hiệu ứng lúc bắn trúng, lúc quái chết, tàu và đạn) và **Juice-2 sau GĐ5** (bloom/glow, âm thanh, tinh chỉnh theo kỹ năng thật). Chủ dự án duyệt 2026-12-01. Các hiệu ứng nằm sẵn trong GĐ2b và GĐ4 (telegraph, hạt EXP, âm "tink"...) không đưa vào Juice. |

**Chưa chốt (dùng giá trị tạm, người dùng chỉnh sau):**
- Base HP riêng của Boss: tạm dùng Base HP của Tròn (200 × 2 = 400), nhân bậc Boss x25.
- Hệ số thời gian, level, độ khó trong trận, tỉ lệ rơi power-up, tốc độ quái, nhịp sinh quái, nội dung các "Bộ" quái ngoài Bộ 1.
- Thời gian bất tử sau khi bị đánh (hiện code cũ là 1200 ms): tạm giữ.

## 3. Chỉ số cơ bản

| Chỉ số | Giá trị đầu |
|---|---|
| HP | 100 |
| Atk | 100 |
| % tăng sát thương | 0% |
| % chí mạng | 5% |
| % sát thương chí mạng | 50% (sát thương chí mạng = ×(1 + 0,5)) |
| % giảm HP kẻ địch | 0% |
| % hiệu suất EXP | 0% |
| % giảm sát thương nhận | 0% |
| % né | 5% |

- Atk thực tế = Atk cơ bản × (1 + %tăng Atk). Menu tạm dừng hiển thị phần Atk thêm dưới dạng **số Atk cộng thêm** khi người chơi bấm vào chỉ số đó.
- **Tỉ lệ né và hồi chiêu dùng chung bộ công thức** với phần còn lại: cộng dồn thô từ mọi nguồn (đồ, nâng cấp, Dev Mode), trần cứng tại hằng số trong `config.ts`.
- "Chỉ số thô" (như điểm hồi chiêu X) có thể cộng trực tiếp (Dev Mode, power-up). Chỉ số **không phải thô** (như `damageBonus` của nâng cấp, xN lần) **không** thể cộng bằng công cụ Dev.

## 4. Công thức sát thương

```
Sát thương = Bội số thực tế × Atk thực tế × (1 + %tăng sát thương) × (nếu chí mạng: 1 + %sát thương chí mạng)

Bội số thực tế = Bội số gốc của kỹ năng
               × (1 + damageBonus)        // cộng dồn từ các dòng "Sát thương +X%"
               × xN1 × xN2 × ... × xNn    // các dòng "Sát thương xN lần"

Atk thực tế    = Atk cơ bản × (1 + %tăng Atk)
```

- Ví dụ: Trợ thủ gốc 170%, Lv2 và Lv3 đều "+50%" → `damageBonus = 1.0` → bội số 170% × 2 = 340%; Bầy Đàn (x2.5) → 850%.
- Số sát thương nhảy lên và HP trên khối quái hiển thị **tối đa 4 ký tự**, dấu phẩy thập phân: `850`, `4k`, `8,5k`, `12k`, `1M`.

## 5. Giảm hồi chiêu (CDR) và soft lock

- Cooldown thực tế = Cooldown gốc × (1 − CDR_thực / 100).
- X (điểm hồi chiêu thô) = tổng % giảm hồi chiêu cộng dồn từ mọi nguồn của **kỹ năng đó**.
- Trần cứng: CDR thực tối đa **90%**.
- Quy luật giảm hiệu suất theo từng bậc 10% **CDR thực**:

| Bậc CDR thực | Hiệu suất (mỗi 1% CDR thực tốn bao nhiêu X) |
|---|---|
| 0 → 10% | 1.0000 |
| 10 → 20% | 0.8000 |
| 20 → 30% | 0.6400 |
| 30 → 40% | 0.5120 |
| 40 → 50% | 0.3584 |
| 50 → 60% | 0.2509 |
| 60 → 70% | 0.1505 |
| 70 → 80% | 0.0903 |
| 80 → 90% | 0.0542 |

- Cách tính: duyệt từng bậc, mỗi bậc tiêu tốn `10 / hiệu_suất` điểm X để đi hết 10% CDR thực; X còn dư thì nhân hiệu suất bậc hiện tại.
- **Mốc unit test bắt buộc** (X → CDR thực):

| X | CDR thực |
|---|---|
| 10.00% | 10.00% |
| 22.50% | 20.00% |
| 38.13% | 30.00% |
| 57.66% | 40.00% |
| 85.56% | 50.00% |
| 125.42% | 60.00% |
| 191.85% | 70.00% |
| 300.00% | 79.77% |
| 302.57% | 80.00% |
| ≥ 487.11% | 90.00% (trần) |

- **Đã chốt:** các thuộc tính ghi "Hồi chiêu +50%" (làm chậm) là **X âm** → cooldown = gốc × (1 + 0,5), không qua soft lock. Soft lock chỉ áp dụng cho X dương.

## 6. Quái, hành vi và HP

### 6.1 Hành vi

- **Screen wrap**: quái **không nhắm** (Tam giác, Vuông) qua đáy thì vòng lại từ đỉnh (giữ x), ra mép trái/phải thì vòng sang mép đối diện. Khi quái được đưa lên đỉnh (quái không nhắm vòng đáy→đỉnh hoặc quái nhắm xuất hiện lại) mà nằm trong vùng 110px sát mép trái/phải, quái trôi nhẹ về giữa cho tới khi ra khỏi vùng (`centerDrift`).
- **Telegraph** (chỉ quái **nhắm mục tiêu**: Tròn, Máy bay giấy): trước khi lao/bám đuổi, quái khựng ~0,8s, đổi màu và phát sáng viền. Tam giác và Vuông **không có** telegraph, chỉ đi xuống ngay từ lúc xuất hiện.
- **Tăng tốc khi trật**: tốc độ cộng dồn **tuyến tính theo số lần trật** (cộng, không nhân lũy tiến). Chủ dự án chốt lại 2026-12-01:
  - Quái có nhắm: +10% tốc độ gốc mỗi lần trật, cap **x1,5** (đạt cap ở lần 5).
  - Quái không nhắm: +5% tốc độ gốc mỗi lần trật, cap **x1,25** (đạt cap ở lần 5).
- **Quái nhắm trật** (ra khỏi màn hình ở bất kỳ mép nào): xuất hiện lại ở mép trên (x ngẫu nhiên, ưu tiên chỗ trống), trượt xuống hàng chờ mới, **báo hiệu rồi nhắm lại** vị trí người chơi lúc đó (không lảng vảng/đứng chờ lại).
- **Quái không đè nhau** (chủ dự án duyệt 2026-12-01): hai quái quá gần thì bị đẩy nhẹ ra xa nhau (không đổi pha/vận tốc), và khi sinh/xuất hiện lại ở trên thì ưu tiên chỗ trống.

| Hình | Base HP | Hành vi |
|---|---|---|
| Tam giác | 160 | Đi thẳng đứng xuống ngay từ lúc xuất hiện (không nhắm, không báo hiệu). |
| Vuông | 130 | Đi xuống theo quỹ đạo zic-zac theo phương ngang (không nhắm, không báo hiệu). |
| Tròn | 200 | Trượt xuống hàng chờ, lảng vảng 5-7s → khựng 0,8s → khóa vị trí người chơi và lao xuống (nhắm). |
| Máy bay giấy | 100 | Trượt xuống hàng chờ, đứng yên 2s → khựng 0,8s → bay lượn bám đuổi liên tục tọa độ người chơi (nhắm). |

- Bậc quái: Thường, Tinh anh, Siêu cấp, Boss (xem hệ số HP bên dưới).

### 6.2 Công thức HP (tạm thời)

```
HP = BaseHP(hình) × BASE_HP_GLOBAL_MUL × Bậc × ĐộKhóMàn × Thời gian × Level
   × ĐộKhóTrongTrận × ĐộKhóBoss × Endless × (1 − %GiảmHP)
```

| Thành phần | Giá trị tạm | Ghi chú |
|---|---|---|
| `BASE_HP_GLOBAL_MUL` | **2** | Nút chỉnh tổng. |
| Bậc | Thường ×1, Tinh anh ×5, Siêu cấp ×10, Boss ×25 | |
| ĐộKhóMàn | 1.0 | Mỗi màn tự đặt. |
| Thời gian | `1.10 ^ số phút đã chơi` (liên tục, không làm tròn) | Đồng hồ trận dừng trong Boss Wave. |
| Level | `1 + 0.01 × min(Lv, 100)` | Scale nhẹ. |
| ĐộKhóTrongTrận | `1 + 0.25 × số Boss đã qua` | Tăng sau mỗi Boss. |
| ĐộKhóBoss | 1.0 | Chỉ trong Boss Wave, áp cho cả quái và Boss. |
| Endless | Chu kỳ 1: ×2 (×3 ở Boss Wave); chu kỳ 2: ×4 (×6); chu kỳ 3: ×6 (×9)... | Làm ở giai đoạn sau cùng. |
| %GiảmHP | Cap 90% (hằng số) | Tránh HP âm. |

- `Math.round`, tối thiểu 1. Hàm thuần trong `formulas.ts`, mọi hằng số trong `config.ts`.
- Ví dụ Tròn thường: phút 0 Lv1 ≈ 404; phút 4 Lv15 ≈ 673; phút 7 Lv25 sau 1 Boss ≈ 1.218; phút 10 Lv35 sau 2 Boss ≈ 2.101. Boss phút 4 khoảng 16.800 (giá trị tạm).

### 6.3 Sát thương quái gây ra

```
Sát thương nhận = 15 × ĐộKhóTrongTrận × HệSốSátThươngQuái
                  × (Boss Wave và là va chạm: ×2) × (1 − %giảmSátThương)
Sau đó chặn tối đa 49% HP tối đa người chơi cho một đòn.
```

- Quái khó nhằn có hệ số giảm sát thương riêng (đặt trong `data/enemies.ts`).
- `%né`: nếu né thì không nhận sát thương và quái **không** chết khi va chạm.
- Cho tiếp tục dùng thời gian bất tử sau khi bị đánh (tạm 1200 ms, `ctx.simTime`).

## 7. Spawner 3 tầng (đồng hồ trận chạy liên tục)

### Tầng 1: Túi ngẫu nhiên (Enemy Bag)
- Quái gom thành **Bộ (Túi)** có số lượng cụ thể. Bộ 1 (0p–2p) gồm: Tròn ×3, Tam giác ×2, Vuông ×1 (số liệu người dùng cho).
- Bốc ngẫu nhiên từng con thả ra; hết túi tự nạp lại.
- Mỗi Bộ có hạn dùng theo mốc phút; sang mốc phút cao hơn thì thay bằng Bộ mới. **Các Bộ khác Bộ 1 do Claude đề xuất khi làm GĐ3**, người dùng chỉnh.

### Tầng 2: Format Wave (đội hình định kỳ, như game bắn ruồi)
- Khi kích hoạt, đồng hồ trận **vẫn chạy**.
- Quái lẻ cũ trên sân **tắt screen wrap** để tự biến mất khi qua rìa.
- Quái Format Wave được **vượt giới hạn quái tối đa** thông thường.
- Hồi chiêu Format Wave chỉ bắt đầu tính **sau khi đội hình đã thả xong**.
- Đề xuất khởi điểm (Claude đặt, người dùng chỉnh): hồi chiêu 75s; đội hình hàng ngang, chữ V, cột, vòng tròn.

### Tầng 3: Boss Wave
- Chạm mốc: **đồng hồ trận dừng hoàn toàn**; ngừng bốc túi; quái cũ trôi ra rìa biến mất.
- Xuất hiện Boss + một lượng quái cận vệ cố định (đề xuất khởi điểm: 6).
- Điều kiện qua: diệt sạch cận vệ + Boss thì đồng hồ chạy tiếp (Boss phút 10 → Chiến thắng).
- Tái dùng `BossSystem` (pattern đạn, enrage) nhưng HP theo §6.2 và mốc theo thời gian thay vì theo wave.
- Boss rơi 1–2 hạt EXP lớn kèm nhiều hạt nhỏ.

## 8. EXP, cấp độ, thẻ, power-up

### 8.1 Hạt EXP (giá trị cố định cả trận)
| Hạt | EXP | Nguồn |
|---|---|---|
| Nhỏ (chấm sáng mờ Cyan) | 10 | Mọi quái thường |
| Trung (thoi vàng neon) | 50 | Tinh anh rơi 1, Siêu cấp rơi 2 |
| Lớn (đa giác tím/đỏ) | 250 | Boss rơi 1–2 |

- Quỹ đạo **2 nhịp**: 0,25s đầu văng ngẫu nhiên và giảm tốc; sau đó uốn cong, tăng tốc dần lao vào tàu, có vệt đuôi mờ ngắn.
- **Giới hạn 50 hạt** hiển thị cùng lúc; vượt thì EXP mới cộng dồn vào hạt gần nhất (hạt đó sáng và lớn hơn một chút).
- Nhặt hạt: viền tàu nháy (micro-pulse); âm "tink" tăng cao độ theo chuỗi nhặt liên tiếp ngắn hạn.
- Lên cấp: đóng băng toàn bộ hạt, hiện bảng 3 thẻ; EXP dư cộng sang thanh mới.
- `% hiệu suất EXP` nhân vào EXP nhận.

### 8.2 EXP cần để lên cấp (Lv → Lv+1), `floor` ở phần nhân hệ số

| Chặng | Phạm vi Lv | Công thức |
|---|---|---|
| 1 | 1 → 24 | `15 + 10·Lv` |
| 2 | 25 → 49 | `265 + 20·(Lv−25) + floor(0.15·(Lv−25)²)` |
| 3 | 50 → 74 | `860 + 35·(Lv−50) + floor(0.4·(Lv−50)²)` |
| 4 | 75 → 99 | `1985 + 70·(Lv−75) + floor(1.2·(Lv−75)²)` |
| 5 | 100+ | `4485 + 180·(Lv−100) + floor(3.5·(Lv−100)²)` |

- **Mốc kiểm** (unit test): 1→2 = 25; 10→11 = 115; 24→25 = 255; 25→26 = 265; 40→41 = 598; 50→51 = 860; 65→66 = 1475; 75→76 = 1985; 99→100 = 4356; 100→101 = 4485; 110→111 = 6635; 120→121 = 9485.
- Lv 1–99: mỗi cấp chọn 1/3 thẻ kỹ năng/nâng cấp chính. Lv 100+ (làm sau): mỗi cấp chọn 1/3 **buff bị động nhỏ** cộng dồn vô hạn.
- Khi chạm `LEVEL_CAP_TEMP` (35): ngừng lên cấp (thanh EXP không tiếp tục).

### 8.3 Power-up mới (hiếm hơn hẳn; tỉ lệ rơi tạm đặt trong `config.ts`)
| Loại | Hiệu ứng |
|---|---|
| Hồi máu | Hồi **30 HP** |
| Tăng tấn công | **+40% Atk** và **−15% hồi chiêu** (cộng vào X thô) trong **10s** |
| Bất tử | Bất tử **10s** |

- Mọi thời lượng dùng `ctx.simTime`.

## 9. Kỹ năng đang dùng (6 phép). W.I.P: từ Pháo yểm trợ trở đi **không dùng**

**Quy ước đọc:**
- "Sát thương gốc" là bội số gốc (% Atk). "Sát thương +X%" cộng vào `damageBonus` của kỹ năng đó (§2 mục 4). "Sát thương xN" nhân vào bội số thực tế.
- **Mỗi "xN lần sát thương" trong một nâng cấp là một thừa số duy nhất**, không nhân dồn lũy thừa (§2 mục 22). Nếu nâng cấp ghi "×k với mỗi số lượng" thì thừa số = `1 + (k−1) × n`.
- "Số lượng +N" cộng vào số lượng. "Số lượng xN" nhân số lượng.
- "Kích cỡ", "Phạm vi nổ", "Thời lượng": cộng % vào hệ số riêng của thuộc tính đó rồi nhân vào giá trị gốc.
- "Hồi chiêu −X%": cộng X vào điểm hồi chiêu thô của kỹ năng. "Hồi chiêu +X%": X âm (làm chậm). "Hồi chiêu gốc ±Ns" và "Hồi chiêu +Ns": chỉnh thời gian gốc trực tiếp.
- Một số mô tả thuộc tính còn mơ hồ (đánh dấu ⚠). **Khi làm kỹ năng đó, hỏi người dùng trước khi code phần mơ hồ.**
- Kỹ năng thường tối đa Lv7 (chọn 1/3 thuộc tính ở Lv7). Ngoại lệ **Đạn Năng Lượng**: 2 mốc thuộc tính (Lv5 và Lv9).

### 9.1 Đạn Năng Lượng (tối đa Lv9, hai mốc thuộc tính)
- Gốc: sát thương **100%**, số lượng **1**, hồi chiêu gốc **0,5s**; bắn đạn thẳng về phía trước. (Là kỹ năng khởi đầu của mọi lần chơi.)

| Cấp | Nâng cấp |
|---|---|
| 2 | Số lượng +1 |
| 3 | Sát thương +100% |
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
| 2 | Sát thương +50%, Số lượng +1 |
| 3 | Sát thương +50%, Hồi chiêu −10% |
| 4 | Sát thương +50%, Số lượng +2 |
| 5 | Sát thương +50%, Hồi chiêu −10% |
| 6 | Sát thương +50%, Số lượng +2 |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Quân Đội**: mỗi Trợ thủ giảm hồi chiêu gốc của Trợ thủ 0.04s; Hồi chiêu −20%.
2. **Bầy Đàn**: Trợ thủ phóng thẳng vào mục tiêu; Sát thương **x2.5**.
3. **Hợp Thể**: hợp toàn bộ Trợ thủ thành 1 Trợ thủ duy nhất bắn ngẫu nhiên (hình nón 85°) tỏa ra phía trước, **+15 phát bắn mỗi Trợ thủ**; Hồi chiêu +500% (X = −500, cooldown ×6).

### 9.3 Bom lửa (Lv7)
- Gốc: sát thương **210%**, phạm vi nổ x1, số lượng **1**, hồi chiêu gốc **1,5s**. Cơ chế: bắn đạn nổ về phía kẻ địch.

| Cấp | Nâng cấp |
|---|---|
| 2 | Số lượng +1 |
| 3 | Sát thương +100% |
| 4 | Phạm vi nổ +20%, Hồi chiêu −10% |
| 5 | Số lượng +1, Hồi chiêu −10% |
| 6 | Sát thương +150% |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Khí ăn mòn**: sau khi nổ để lại vùng khí độc tồn tại 3s, gây 100% sát thương Bom lửa mỗi giây (DoT); Sát thương −30%.
2. **Bom nhiệt hạch**: hợp bom lửa thành duy nhất; sát thương và phạm vi nổ nhân thừa số **`1 + 0,15 × n`** (n = tổng số lượng bom được hợp, một thừa số duy nhất, không lũy thừa, theo §2 mục 22; ví dụ 3 bom → ×1,45); Sát thương +80%. (Đã chốt với người dùng.)
3. **Pháo hoa**: bom tách thành 3 sau 0.2s (hình nón 40°); Sát thương −25%.

### 9.4 Hạt năng lượng (Lv7)
- Gốc: sát thương **225%**, kích cỡ x1, **thời lượng 0.2s** (hạt biến mất dần như đom đóm), số lượng **5**, hồi chiêu gốc **3,3s**. Cơ chế: bắn đạn về phía trước.

| Cấp | Nâng cấp |
|---|---|
| 2 | Sát thương +50%, Số lượng +3 |
| 3 | Sát thương +50%, Hồi chiêu −10% |
| 4 | Sát thương +50%, Số lượng +3 |
| 5 | Sát thương +50%, Hồi chiêu −10% |
| 6 | Sát thương +50%, Số lượng +4 |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Từ trường**: khi hết thời lượng, tất cả hạt quay về nhân vật; Số lượng +5, Tốc độ bay +40%.
2. **Pháo sáng**: tỏa mọi hướng cùng lúc và phát nổ gây **gấp đôi** sát thương khi hết thời gian tồn tại (phạm vi nổ x1); Sát thương +30%.
3. **Hạt tích điện**: hạt gây sát thương mỗi 0,3s; Thời lượng +0.5s, Kích cỡ +30%, Sát thương −25%.

### 9.5 Sốc Điện (Lv7)
- Gốc: sát thương **150%**, kích cỡ x1, số lượng **2**, hồi chiêu gốc **2s**. Cơ chế: bắn [số lượng] tia điện ngắn về phía kẻ địch, xuyên mọi kẻ địch.

| Cấp | Nâng cấp |
|---|---|
| 2 | Sát thương +50%, Số lượng +1 |
| 3 | Sát thương +50%, Hồi chiêu −10% |
| 4 | Sát thương +50%, Số lượng +2 |
| 5 | Sát thương +50%, Hồi chiêu −10% |
| 6 | Sát thương +50%, Số lượng +2 |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Điện cảm**: mỗi tia sau khi trúng mục tiêu đầu nảy chuỗi sang 1–3 kẻ địch lân cận; Sát thương +50%.
2. **Siêu dẫn**: phóng điện liên hoàn vào kẻ địch gần nhất; bỏ giới hạn chiều dài; Sát thương **x3**, Kích cỡ x2.
3. **Công suất lớn**: chiều dài x4, Sát thương **x1,75**, Hồi chiêu −15%.

### 9.6 Đạn bắn tỉa (Lv7)
- Gốc: sát thương **450%**, số lượng **1**, hồi chiêu **2s**. Cơ chế: lập tức đánh trúng [số lượng] kẻ địch gần nhất.

| Cấp | Nâng cấp |
|---|---|
| 2 | Sát thương +50%, Số lượng +1 |
| 3 | Sát thương +50%, Hồi chiêu −10% |
| 4 | Sát thương +50%, Số lượng +2 |
| 5 | Sát thương +50%, Hồi chiêu −10% |
| 6 | Sát thương +50%, Số lượng +2 |
| 7 | **Chọn 1 thuộc tính** |

Thuộc tính Lv7:
1. **Bụi sao**: bắn liên tục 1–3 lần mỗi đợt; Hồi chiêu −25%.
2. **Rải bom**: mở rộng diện rộng, bắn tuần tự tại các điểm ngẫu nhiên (hình nón 85°), phạm vi nổ x1; Sát thương +80%.
3. **Khai Phá**: phạm vi nổ x2.5; hợp toàn bộ đạn thành một, gây **nửa sát thương** cho địch ngoài tâm nổ; phạm vi nổ +20% mỗi số lượng; Sát thương **x5**; Hồi chiêu gốc +2s.

### 9.7 Các kỹ năng chưa dùng (W.I.P, không cài)
Pháo yểm trợ, Blizzard, Tsunami, Frost Nova, Incineration, Arcane Ray, Satellite, Electric Zone, Cyclone, Lava Zone, Flash Shock, và nhóm hỗ trợ (Overclock, Shield, Magic Circle...). Bảng chi tiết nằm trong file `Bảng Kĩ Năng Cơ Bản - Nhánh Nâng Cấp Chi Tiết.docx` của người dùng; khi nào người dùng nói hết W.I.P thì mới làm.

## 10. Thành tựu
- **Giữ** hệ thống thành tựu hiện có. Điểm số/wave/khiên đã bỏ nên một số thành tựu (dựa vào `score`, `wave`, `blocks`) có thể hết nghĩa.
- Ở GĐ0: **liệt kê** các thành tựu bị ảnh hưởng và **hỏi người dùng** định nghĩa lại; không tự đổi hay xóa. Không đổi `id` thành tựu và key lưu trữ đã có.

## 11. Dev Mode (bật trong Cài đặt)
Công cụ: **bất tử**, **lên cấp ngay**, **thêm kỹ năng ở cấp chỉ định**, **nhảy tới phút X**, **gọi Boss**, **cộng điểm hồi chiêu thô** (và các chỉ số thô khác). Chỉ số không-thô (như `damageBonus`) không cộng được. Lưu cờ bật/tắt qua `src/core/storage.ts` (key mới, không đụng key cũ).

## 11b. Font chữ (quyết định 23)

| Font | Dùng cho |
|---|---|
| D-DIN Bold (`DDIN` 700) | Số sát thương nhảy lên |
| D-DIN Condensed Bold (`DDINCondensed` 700) | HP trên khối quái (≤4 ký tự) |
| D-DIN Regular/Bold (`DDIN`) | Số trong HUD DOM (HP, cấp, EXP, thời gian) |
| Barlow Medium/SemiBold/Bold (qua `GameText`) | Mọi chữ còn lại: nút, tiêu đề, tên kỹ năng, mô tả, menu |

- **D-DIN không có dấu tiếng Việt** (thiếu ạ ả ấ ầ ế ệ ơ ư...), nên chỉ dùng cho số. Barlow đủ glyph tiếng Việt.
- `GameText` là font ghép khai báo trong `style.css`: chữ số và `% + × /` lấy từ D-DIN (`unicode-range`), ký tự khác lấy từ Barlow. Nhờ vậy câu như "Sát thương +50%" tự dùng đúng font cho từng phần, và cả DOM lẫn Phaser `Text` đều dùng được.
- File font ở `public/fonts/` (không đổi tên, không chuyển định dạng, theo điều khoản OFL về tên font gốc), kèm hai file giấy phép `OFL.txt` (Barlow) và `SIL Open Font License.txt` (D-DIN).
- Chuỗi font và timeout nạp ở `GAME_CONFIG.FONT` (`config.ts`); `BootScene` chờ nạp xong mọi `@font-face` (có timeout) rồi mới tạo texture và vào `GameScene`, vì Phaser `Text` không tự vẽ lại khi font về muộn. `GameText` phải có đủ cả hai face (Barlow khai báo trước, D-DIN chỉ số khai báo sau) cho **mỗi** weight dùng trong game (400-700), vì trình duyệt chọn weight trước rồi mới xét unicode-range; thiếu weight nào thì chữ ở weight đó rơi về font dự phòng.
- Trạng thái: đã áp dụng cho HUD canvas, chữ nổi, số sát thương, HP trên khối và toàn bộ DOM UI hiện có (2026-12-01, `untested` cho đến khi chủ dự án xác nhận). Tên kỹ năng/thẻ (GĐ4/GĐ5) và UI mới (GĐ6) chỉ cần dùng `GAME_CONFIG.FONT.TEXT` hoặc `var(--font-ui)`.

## 12. Lộ trình theo giai đoạn và trạng thái

> Quy tắc chung: mỗi GĐ một lượt nhỏ, chạy được. Trước GĐ0 người dùng **commit một mốc**. Sau mỗi GĐ: báo file đổi, lệnh `npm run typecheck && npm run lint && npm run knip` và `npm run build` (không tự chạy `npm test` trừ khi được yêu cầu), bước test tay; ghi Handoff Log (`untested` nếu chưa test). Mọi con số cân bằng ở `config.ts`; kiểu dùng chung ở `types.ts`; dữ liệu tĩnh ở `src/data/`; logic mới ở `src/game/systems/` (mỗi system có `reset()`). Cooldown/buff dùng `ctx.simTime`. Không cấp phát trong `update`; dùng pool. Đọc skill Phaser phù hợp trong `node_modules/phaser/skills` trước khi viết code Phaser; không dùng API Phaser 3 đã bỏ.

### Trạng thái
- [x] **GĐ0**: Dọn lõi cũ (xong và đã test 2026-12-01)
- [x] **GĐ1**: Chỉ số và công thức thuần (có unit test) (xong và đã test 2026-12-01)
- [x] **GĐ2**: Quái mới, HP, hiển thị số (xong và đã test 2026-12-01, gồm 2a, 2b, 2c và phần hoàn thiện 6 điểm)
- [x] **Juice-1**: Cảm giác đã tay, đợt 1 (sau GĐ2c) (xong J1a, làm lại J1b + hành vi quái + bloom neon, J1c + nâng cấp đồ họa phong cách Nova Drift; phần J1b/J1c `untested`)
- [x] **GĐ3**: Spawner 3 tầng và Boss Wave (xong và đã pass typecheck/lint/knip/build, `untested`)
- [ ] **GĐ4**: EXP, cấp độ, màn chọn thẻ (khung) (đang dở: xong core/data/CardSystem/audio/textures + HTML/CSS/UI; còn ExpOrbSystem + nối GameScene/PlayerSystem/HudOverlay/CollisionSystem)
- [ ] **GĐ5**: Kỹ năng thật (từng kỹ năng một)
- [ ] **Juice-2**: Cảm giác đã tay, đợt 2 (sau GĐ5)
- [ ] **GĐ6**: Power-up mới, menu tạm dừng, Dev Mode, màn kết thúc, tài liệu
- [ ] **Sau cùng**: Endless Mode, Overlevel Lv100+, Chúc phúc, Di vật, bỏ `LEVEL_CAP_TEMP`

### GĐ0: Dọn lõi cũ
- **Làm:** bỏ chọn tàu, bảng xếp hạng, selector độ khó, tính wave theo điểm, điểm số/điểm cao nhất, `weaponLevel`, khiên, 3 power-up cũ. Giữ nguyên key `localStorage`. Liệt kê thành tựu bị ảnh hưởng (§10).
- **File dự kiến:** `GameContext.ts`, `PlayerSystem.ts`, `PowerUpSystem.ts`, `EnemySystem.ts`, `CollisionSystem.ts`, `BossSystem.ts`, `HudOverlay.ts`, `GameScene.ts`, `config.ts`, `types.ts`, `data/ships.ts`, `src/ui/*`, `src/core/storage.ts` (chỉ ngừng dùng, không đổi key).
- **Xong khi:** game vẫn chạy được (tàu bắn đạn, có quái đơn giản, trừ HP), `npm run check` sạch (không Knip báo thừa), không còn tham chiếu `score`/`wave`/ship/leaderboard trong luồng chơi.
- **Rủi ro:** chạm nhiều file UI; xóa hẳn code tàu/leaderboard (git đã giữ lịch sử) để Knip không báo.

### GĐ1: Chỉ số và công thức thuần
- **Làm:** `StatsSystem.ts` (HP 100, Atk 100, chí mạng, né, giảm sát thương, hiệu suất EXP…); `formulas.ts`: sát thương tổng quát, CDR có soft lock, EXP lên cấp 5 chặng, rút gọn số ≤4 ký tự, HP quái (§6.2), sát thương quái nhận (§6.3). Hằng số trong `config.ts`.
- **Test:** Vitest đã có sẵn (`npm run check` chạy test); thêm các mốc CDR (§5) và EXP (§8.2) vào `formulas.test.ts`.
- **Xong khi:** các hàm thuần trả đúng các mốc; chưa đụng gameplay.

### GĐ2: Quái mới và HP
- **Làm:** 4 hình (Tam giác, Vuông, Tròn, Máy bay giấy) với hành vi §6.1, telegraph, screen wrap, tăng tốc khi lao trật; HP theo §6.2; hiển thị HP trên khối và số sát thương nhảy (pool); vỡ thành mảnh neon; quái tự chết khi gây sát thương va chạm (§6.3).
- **File dự kiến:** `EnemySystem.ts`, `data/enemies.ts` (mới), `textures` (vẽ procedural), `CollisionSystem.ts`, `EffectsSystem.ts`, `formulas.ts`.
- **Xong khi:** 4 loại quái chạy đúng hành vi, sát thương/HP hiển thị đúng định dạng.

### Juice-1: Cảm giác đã tay, đợt 1 (làm sau GĐ2c)
- **Mục tiêu:** làm mỗi phát bắn trúng và mỗi con quái chết "đã tay". Không phụ thuộc kỹ năng nên làm sớm được.
- **Đã xong trước (2026-12-01):** số sát thương pop, quái có màu + chi tiết, hit punch cho quái (phình nhẹ rồi thu về), nháy dịu khi trúng đạn (quái và Boss).
- **Nhóm A, lúc bắn trúng:** hit-stop (khựng cố định 100 ms khi hạ Boss; quái thường không khựng; chí mạng không kích hoạt hit-stop hay rung), rung camera theo cỡ sát thương (hiện chỉ có rung ở Boss), hit punch nhẹ cho Boss (khoảng 3-4%), số sát thương to và đậm hơn theo mốc sát thương.
- **Nhóm B, lúc quái chết (và đạn trúng):** làm lại theo phong cách Nova Drift. Đạn trúng quái/Boss hiện một cầu lửa nhỏ cam vàng (~120 ms), không hạt. Quái thường chết: 1 cầu lửa cam vàng (~220 ms) + sóng xung kích mảnh màu cam (~450 ms) + ít tàn lửa giảm tốc theo hàm mũ (~250 ms), màu cố định không theo màu quái. Boss chết: nhiều cầu lửa chồng lên nhau nổ lệch trong ~400 ms + ~40 tia lửa văng xa có giảm tốc + ~40 hạt tro xám bay chậm (~1,8 s) + sóng xung kích lớn (~700 ms) + chớp trắng toàn màn hình nhẹ (~35%, mờ trong ~350 ms; chỉnh 0 để tắt). Bậc cao (Tinh anh, Siêu cấp, Boss) nổ lớn và rung mạnh hơn.
- **Nhóm C, tàu và đạn:** ánh lóe ở nòng súng, lửa đẩy sau tàu, vệt đuôi đạn mờ dần, tàu nghiêng nhẹ theo hướng di chuyển, viền tàu nháy khi nhận sát thương, viền đỏ nhạt khi HP thấp.
- **File dự kiến:** `EffectsSystem.ts`, `PlayerSystem.ts`, `EnemySystem.ts`, `BossSystem.ts`, `CollisionSystem.ts`, `textures.ts`, `config.ts` (nhóm hằng số mới cho từng hiệu ứng).
- **Quy ước:** dùng pool, không tạo tween theo từng va chạm, mọi thời gian theo `ctx.simTime`; mỗi hiệu ứng có hệ số trong `config.ts` để chỉnh hoặc tắt; rung màn hình tôn trọng cài đặt `shakeEnabled` sẵn có.
- **Đã chốt (2026-12-01):** hit-stop **chỉ khựng hình ảnh** (không dừng `simTime`, nên cooldown và nhịp sinh quái không lệch). Mọi đợt vẫn lập kế hoạch chi tiết, chờ duyệt rồi mới sửa code.
- **Kế hoạch chi tiết (chủ dự án duyệt 2026-12-01).** Chia 3 lượt, làm lần lượt; xong một lượt thì chủ dự án test rồi mới sang lượt sau. Tiến độ từng bước nằm trong Handoff Log (`AGENTS.md`, mục `IN PROGRESS`). Trước khi viết code Phaser đọc skill `particles`, `cameras`, `game-object-components`, `render-textures` trong `node_modules/phaser/skills`.
  - **Đã chốt thêm:** hit-stop chỉ còn **100 ms khi hạ Boss** (chủ dự án bỏ hit-stop 40 ms khi quái thường chết vì gây buồn nôn, 2026-12-01); chí mạng **không** kích hoạt hit-stop và **không** rung màn hình. Chỉ khựng hình ảnh (`simTime` chạy tiếp, nên cooldown và nhịp sinh quái không lệch); tàu người chơi vẫn di chuyển được trong lúc khựng. Số sát thương to/đậm theo mốc `sát thương / Atk thực tế`. Việc nhỏ kèm theo: đổi nhãn HUD trên cùng "GIÁP" thành "HP" (`index.html`; `README.md` đổi "thanh giáp" thành "thanh HP").
  - **J1a, bắn trúng:** (A0) đổi nhãn GIÁP → HP. (A1) `config.ts`: nhóm `JUICE` mới: `HIT_STOP` (`ENEMY_KILL_MS: 40`, `BOSS_KILL_MS: 100`), `SHAKE` (rung nhẹ khi quái chết và khi chí mạng), `BOSS_HIT_PUNCH_SCALE` (~0,035) + `BOSS_HIT_PUNCH_MS`; `DAMAGE_NUMBER.TIERS` (ngưỡng tỉ lệ sát thương/Atk và hệ số cỡ, ví dụ ≤1,5 lần: thường; 1,5-4 lần: +10%; >4 lần: +25%). (A2) `GameContext.ts`: `hitStopUntil` (thời gian thật của scene) + cờ đang hit-stop, reset khi bắt đầu/thoát ván. (A3) `GameScene.ts`: `startHitStop(ms)` tạm dừng `physics.world`; trong `update` hết mốc thì `resume` (chỉ khi `gameState === "playing"`); lúc hit-stop truyền `dtFactor = 0` cho `bossSystem.update`; `pauseGame`/`resumeGame`/`startNewGame`/`returnToMainMenu` xử lý cờ để không xung đột với `physics.world.pause()/resume()` sẵn có. (A4) `CollisionSystem.ts`: callback mới `onHitStop(ms)` (quái chết 40, Boss chết 100), `onShake` nhẹ khi quái chết/chí mạng (camera đang rung thì Phaser bỏ qua lệnh mới nên không cộng dồn; vẫn tôn trọng `shakeEnabled`), truyền tỉ lệ sát thương/Atk cho số sát thương. (A5) `EffectsSystem.ts`: `addDamageNumber` nhận hệ số cỡ theo mốc. (A6) `BossSystem.ts` + `BossData` (`GameContext.ts`): `hitPunchStart`, Boss phình ~3,5% rồi thu về khi trúng đạn (cùng cách với quái).
  - **J1b, lúc quái chết & đạn trúng (làm lại theo Nova Drift):** (B1) `textures.ts`: `fx_fireball` (gradient vàng trắng → cam), `fx_ring` (vòng sóng xung kích), `fx_screen_flash` (chớp trắng phủ màn hình); bỏ `debris_*` và `drawDebrisShape` trong `enemyShape.ts`. (B2) `config.ts`: `JUICE.HIT_FIREBALL`, `JUICE.DEATH` (`FIREBALL`, `SHOCKWAVE`, `SPARK_COLORS`, `SPARK_RESERVE_BURSTS`, `ASH`, `SCREEN_FLASH`, bảng `TIER`). (B3) `EffectsSystem.ts`: emitter tàn lửa theo bậc + emitter tro xám (cùng `DragProcessor` giảm tốc hàm mũ), pool cầu lửa + pool vòng sóng cập nhật tay, hàng chờ cố định cho các cầu lửa nổ lệch của Boss, `Image` chớp trắng phủ màn hình, `spawnBulletHit(x, y)`, `spawnEnemyDeath(tier, x, y)`, `spawnBossDeath(x, y)`, `reset()`. (B4) `CollisionSystem.ts` + `GameScene.ts`: đạn trúng quái/Boss gọi `onBulletHit`; quái chết do đạn/đâm gọi `onEnemyDeath(tier, x, y)`. (B5) Boss chết: nổ lớn theo bảng bậc Boss + chớp trắng toàn màn hình.
  - **J1c, tàu, đạn & đồ họa Nova Drift:** (C1) `textures.ts` + `shipShape.ts` + `enemyShape.ts`: tàu giáp tách khe + lõi trắng (lửa đẩy tách riêng), đạn có đầu trắng + đuôi vệt mờ, quái & Boss giáp phân mảng + viền sáng, đạn Boss tâm trắng halo, tia lửa hình thoi (`fx_spark`), hành tinh tối ngược sáng rim-light, `fx_thruster`, `fx_muzzle`, `fx_low_hp`. (C2) `config.ts`: `JUICE.BG_COLOR`, `MUZZLE`, `THRUSTER`, `SHIP_TILT`, `PLAYER_HIT_FLASH`, `LOW_HP`, tinh chỉnh `BLOOM` & `ENEMY.HIT_FLASH_STRENGTH`. (C3) `PlayerSystem.ts`: lửa đẩy động theo hướng bay, lóe nòng, tàu nghiêng theo hướng di chuyển/kéo tay, nháy sáng thân tàu khi trúng đạn. (C4) `HudOverlay.ts`: viền đỏ nhấp nháy khi HP thấp (dirty-check). `PhaserBackground.ts`: nền tối sâu, tinh vân `ADD`, hành tinh rim-light. `EffectsSystem.ts`: tia lửa thoi xoay theo hướng bay.
  - **Cuối mỗi lượt:** báo file đổi, lệnh `typecheck`/`lint`/`knip`/`build` (không tự chạy `npm test` trừ khi được yêu cầu), bước test tay; ghi Handoff Log `untested`. Cuối J1c: cập nhật `README.md`, `AGENTS.md` (Architecture Map), tick Juice-1 ở *Trạng thái*.
- **Xong khi:** từng hiệu ứng chạy được, không có cấp phát mới trong `update`, bật/tắt hoặc chỉnh được bằng hằng số, chủ dự án thấy bắn trúng và hạ quái "đã" hơn mà không chói mắt.

### GĐ3: Spawner và Boss Wave
- **Làm:** `SpawnSystem.ts`: Túi ngẫu nhiên (Bộ 1 đã có số liệu, Bộ khác đề xuất), Format Wave, Boss Wave (đồng hồ dừng, cận vệ, điều kiện qua, thắng ở phút 10). `BossSystem` tái dùng với HP theo công thức.
- **Xong khi:** đồng hồ trận, 3 mốc Boss ở phút 4/7/10, Format Wave thả đội hình, thắng trận hiển thị màn Chiến thắng (khung).

### GĐ4: EXP, cấp độ, thẻ (khung)
- **Làm:** `ExpOrbSystem.ts` (3 loại, bay 2 nhịp, gộp hạt >50, pitch tăng, micro-pulse); thanh EXP; time-stop khi lên cấp; màn chọn 3 thẻ (50-50 đã có/mới, không trùng); pool chọn thuộc tính riêng; cap Lv35 (`LEVEL_CAP_TEMP`). Dùng 1 kỹ năng mẫu để kiểm khung.
- **Xong khi:** lên cấp dừng game đúng, chọn thẻ hoạt động, hạt không tăng vượt 50.

### GĐ5: Kỹ năng thật
- **Làm:** `SkillSystem.ts` + `data/skills.ts`; mỗi kỹ năng một lượt, **thứ tự đề xuất:** Đạn Năng Lượng → Đạn bắn tỉa → Sốc Điện → Bom lửa → Trợ thủ → Hạt năng lượng. Mỗi kỹ năng: khai báo dữ liệu (gốc, từng cấp, thuộc tính), hành vi, hồi chiêu riêng theo X, `damageBonus`, hiệu ứng.
- **Quan trọng:** trước khi code mỗi kỹ năng, hỏi người dùng các điểm ⚠ trong §9.
- **Xong khi:** từng kỹ năng chạy từ Lv1 đến cấp thuộc tính, mỗi lựa chọn thuộc tính test được.

### Juice-2: Cảm giác đã tay, đợt 2 (làm sau GĐ5)
- **Mục tiêu:** hoàn thiện hình ảnh và âm thanh khi đã có kỹ năng thật để cân chỉnh.
- **Nhóm D, hình ảnh tổng thể:** bloom neon toàn màn hình qua `ParallelFilters` đã đưa lên làm sớm ở phần sửa J1b Lượt 3 (cần đo hiệu năng và tinh chỉnh thông số theo kỹ năng thật); phần còn lại là quang sai màu rất nhẹ lúc rung mạnh (tùy chọn).
- **Nhóm E, âm thanh:** âm khác nhau theo cỡ sát thương, âm riêng cho chí mạng, biến thiên cao độ nhẹ để bắn dồn không đơn điệu.
- **Tinh chỉnh:** cân lại độ rung, hit-stop, bloom, cỡ số sát thương theo từng kỹ năng thật (Đạn Năng Lượng, Sốc Điện, Bom lửa...).
- **Rủi ro:** bloom tốn GPU; cần phương án tắt và kiểm tra FPS. Âm thanh phụ thuộc file âm mới (hỏi chủ dự án nguồn âm).
- **Xong khi:** bloom bật/tắt được và không tụt FPS đáng kể, âm thanh theo cỡ sát thương hoạt động, chủ dự án xác nhận.

### GĐ6: Hoàn thiện
- **Làm:** 3 power-up mới (§8.3), menu tạm dừng (liệt kê chỉ số + danh sách nâng cấp, bấm Atk để xem số cộng thêm), Dev Mode (§11), màn kết thúc (thắng/thua, §2 mục 10), định nghĩa lại thành tựu theo hướng dẫn của người dùng, cập nhật `README.md` + `AGENTS.md`.

### Sau cùng (khi kỹ năng không còn W.I.P)
Endless Mode (hệ số HP chu kỳ), Overlevel Lv100+ (buff bị động vô hạn), Chúc phúc, Di vật, bỏ `LEVEL_CAP_TEMP`, thêm lại hệ thống tàu, các kỹ năng còn lại.

## 13. Rủi ro chung
- GĐ0 chạm nhiều file UI: dễ sót tham chiếu, Knip báo export thừa.
- `GameScene.ts` dễ phình: chỉ điều phối; logic vào system.
- Hiệu năng: nhiều đạn, hạt, số nhảy cùng lúc, bắt buộc pool, không tạo tween theo từng va chạm.
- Scale sát thương: 450% × Atk 100 so với Tròn 400 HP, cần chốt scale trước khi cân bằng HP; mọi con số ở `config.ts`.
- Không bao giờ đổi tên key `localStorage` đã có (mất thành tựu của người chơi).

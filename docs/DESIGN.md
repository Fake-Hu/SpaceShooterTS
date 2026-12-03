# DESIGN: thiết kế game roguelite SpaceShooterTS

Đọc khi làm gameplay, cân bằng, quái, spawner, EXP/thẻ, hiệu ứng. File này chỉ giữ **quyết định và quy tắc** mà code không tự nói được. Công thức nằm ở `src/game/formulas.ts` (có test), số cân bằng ở `src/config.ts`, dữ liệu kỹ năng ở `src/data/skills.ts`, dữ liệu quái/đợt ở `src/data/enemies.ts` và `src/data/waves.ts`.

- Quyết định ở §2 là của chủ dự án (Trần Huy Hoàng): **không tự đổi, hỏi trước**. Mục đánh ⚠ phải được xác nhận trước khi code. Khi một quyết định đổi, sửa tại chỗ và ghi bản cũ vào `docs/archive/decisions.md` (xem `AGENTS.md` mục 3).
- Số mục giữ nguyên như kế hoạch cũ (`ROGUELITE_PLAN.md`, nay chỉ còn trong lịch sử git) vì comment trong code tham chiếu (§6.1, §7, §8, §9). §9 (kỹ năng) nằm ở `docs/SKILLS.md`. Trạng thái giai đoạn nằm ở `docs/STATE.md`.

## 1. Định hướng

- Thể loại: **Shoot 'em up dọc kết hợp Roguelite sinh tồn** (720×1280), phong cách Neon Vector (glow/bloom, particle mảnh vỡ), lấy cảm hứng Nova Drift.
- Vòng lặp: di chuyển bắn các khối hình học → nhặt hạt EXP → lên cấp thì **dừng game** chọn 1/3 thẻ → sống sót qua các mốc thời gian và hạ **Boss Wave**.
- **Thay hẳn** lõi cũ (wave theo điểm, power-up cũ, tim máu, khiên, đạn theo `weaponLevel`). Người chơi chọn 1 trong **6 chiến cơ** ở menu chính để vào trận với **Lv2 kỹ năng tương ứng** (kèm **×1,1 sát thương** kỹ năng đó); HUD thời gian/HP/EXP ẩn ngoài trận.
- Game **lạm phát sức mạnh rất nhanh** (kiểu Gacha), nên mọi con số cân bằng phải nằm ở `config.ts` để chỉnh sau.

## 2. Các quyết định đã chốt (không tự đổi, hỏi người dùng nếu cần đổi)

| # | Quyết định |
|---|---|
| 1 | Thay hẳn lõi cũ bằng lõi roguelite. |
| 2 | **Bỏ**: bảng xếp hạng, điểm số, selector độ khó, 4 thành tựu cũ và `dodge_master`. **Mở lại**: chọn 6 chiến cơ tại menu chính (Lv2 + ×1,1 ST) và màn chọn màn (hiện có Màn 1: Biển Ngân Hà kèm kỷ lục + chế độ Vô tận). **Giữ**: 11 thành tựu roguelite (§10). Không đổi key `localStorage` đã có. |
| 3 | Mỗi chiến cơ khởi đầu với **Lv2** của kỹ năng tương ứng và **×1,1 sát thương** kỹ năng đó (mặc định Xung Kích → Đạn Năng Lượng Lv2). Ở **cấp 1**, người chơi nhận thêm **+300% hiệu suất EXP** (`EXP.LEVEL_1_EFFICIENCY_BONUS`). Không giới hạn số kỹ năng cầm cùng lúc. |
| 4 | "%sát thương" tách thành **2 biến riêng**: nâng cấp (`upgradeDamageBonus`) và thuộc tính (`attrDamageBonus`), rồi nhân nhau: `Bội số gốc × (1 + upgradeDamageBonus) × (1 + attrDamageBonus)`. Các dòng "xN lần" **nhân tiếp** theo §4. |
| 5 | Hồi chiêu: mỗi kỹ năng có **điểm hồi chiêu thô X riêng** (nâng cấp giảm hồi chiêu của nó + nguồn chung, luôn ≥ 0 và qua soft lock, §5). Dòng kiểu "Hồi chiêu gốc −0.075s" hoặc "Hồi chiêu gốc +1.5s" là chỉnh trực tiếp thời gian gốc, không qua X. |
| 6 | Va chạm: quái chỉ **tự chết nếu thực sự gây sát thương** cho người chơi (né/bất tử/bị chặn thì không chết). |
| 7 | Thẻ chọn khi lên cấp: 3 thẻ ngẫu nhiên, **không trùng trong 3 lựa chọn**; tỉ lệ: 35% thẻ **đã có** (nâng cấp) và 65% thẻ **mới** (gồm cả kỹ năng chủ động và bị động; **tạm thời giảm tỉ lệ phép bị động** cho cả 2 nhóm cho đến khi thêm toàn bộ kỹ năng). |
| 8 | Cấp tối đa thật: **100**. **Tạm thời cap ở Lv 60** (hằng số `LEVEL_CAP_TEMP` trong `config.ts`). |
| 9 | Đủ cấp mở thuộc tính: thẻ **nổi bật**; chọn sẽ mở bảng **3 tab thuộc tính** phía trên + khung chi tiết phía dưới (buff xanh lá, debuff đỏ) và nút **Xác nhận**. |
| 10 | Màn 1 (9 phút): Boss Wave xuất hiện mỗi **3 phút** (**phút 3, 6, 9**). Thắng khi diệt Boss phút 9 → màn **Chiến thắng** và mở khóa **Chế độ Vô tận** cho màn đó. Màn kết thúc hiển thị thời gian, cấp, số quái hạ, kỷ lục, danh sách kỹ năng. |
| 11 | Màn chơi **tự đặt hệ số độ khó**; không có selector độ khó. |
| 12 | Base HP (`GLOBAL_MUL = 1`): **Tròn 440, Tam giác 350, Vuông 320, Máy bay giấy 250**. Boss Wave dùng hệ số riêng và Base HP của Tròn. |
| 13 | Chế độ **Vô tận** đã mở sau lần thắng đầu của màn (§6.2). Overlevel (Lv100+), Chúc phúc, Di vật làm **sau cùng**. |
| 14 | Hạt năng lượng: màu vàng, **thời lượng 0,75s** (mờ dần 0,1s khi tắt), xuyên địch (mỗi mục tiêu 1 lần), bắn theo chuỗi ngắt nhịp 0,1s (hết chuỗi mới hồi chiêu). |
| 15 | Sốc Điện hồi chiêu gốc = 2s. Phạm vi kỹ năng đang dùng: chỉ 6 phép (§9). **Từ Pháo yểm trợ trở đi là W.I.P, không dùng, không cài.** |
| 16 | Số lượng kỹ năng thật có thể thay đổi (W.I.P): thiết kế `data/skills.ts` để thêm kỹ năng mới không phải sửa lõi. |
| 17 | Có **Dev Mode** bật trong Cài đặt (xem §11). |
| 18 | Power-up cũ bỏ; có 3 power-up mới, **xuất hiện hiếm** (§8). |
| 19 | Menu tạm dừng ghi **tất cả chỉ số** và có mục xem **đã nâng cấp gì**. |
| 20 | **Đạn Năng Lượng Lv6 và Lv7** mỗi cấp là **chọn 1 trong 2**: "Số lượng +1" hoặc "Sát thương +100%" (không nhận cả hai). |
| 21 | Thuộc tính ghi "Hồi chiêu +N%" (làm chậm, vd +50%, +500%) **tách riêng khỏi điểm hồi chiêu thô X**: cộng dồn vào hệ số làm chậm rồi nhân `(1 + tổng làm chậm)`, không triệt tiêu với X dương và không qua soft lock (§5). |
| 22 | **Mỗi "xN lần sát thương" trong một nâng cấp chỉ là MỘT thừa số duy nhất** trong Bội số thực tế, không nhân dồn lũy thừa. Với dạng "×1,15 mỗi số lượng" (Bom nhiệt hạch) thì thừa số = `1 + 0,15 × n` (tuyến tính), không phải `1,15^n`. Áp dụng cho mọi nâng cấp có "x lần sát thương". |
| 23 | **Font chữ** (thay quyết định cũ Bebas Neue/ExcelsiorSans/Mikodacs, chủ dự án đổi 2026-12-01 để theo phong cách Honkai Star Rail): **D-DIN** (Regular, Bold, Condensed Bold) **chỉ cho số** (số sát thương, HP trên khối, HP/chỉ số trong HUD); **Barlow** (Medium, SemiBold, Bold) cho mọi chữ còn lại, vì D-DIN không có dấu tiếng Việt (xem §11b). Cả hai giấy phép OFL, file ở `public/fonts/`. |
| 24 | **Thêm bước "Juice" (cảm giác đã tay)**, chia hai đợt: **Juice-1 sau GĐ2c** (hiệu ứng lúc bắn trúng, lúc quái chết, tàu và đạn) và **Juice-2 sau GĐ5** (bloom/glow, âm thanh, tinh chỉnh theo kỹ năng thật). Chủ dự án duyệt 2026-12-01. Các hiệu ứng nằm sẵn trong GĐ2b và GĐ4 (telegraph, hạt EXP, âm "tink"...) không đưa vào Juice. |
| 25 | **Kỹ năng bị động & Boss Wave**: 6 bị động (Tăng tấn công, Tăng chí mạng, Tăng máu, Tăng ST chí mạng, Tăng né, Giảm hồi chiêu); thẻ mới màu trắng xanh dương, nâng cấp màu trắng xanh lá. Cận vệ Boss Wave đều là Tinh Anh và không biến mất. Bỏ hoàn toàn hệ số Endless trong HP. |

**Quyết định bổ sung** (chủ dự án chốt khi làm GĐ1–Juice-1, đã test):
- Trần né 70%, trần giảm sát thương nhận 80% (`STATS.MAX_*`). Né dùng cộng thô + trần (không soft lock). Sát thương nhận và sát thương gây ra đều làm tròn, tối thiểu 1.
- Né thành công cho bất tử nhấp nháy 600 ms (`PLAYER.DODGE_INVINCIBLE_MS`); quái va chạm khi người chơi đang bất tử hoặc vừa né thì không chết.
- Kích cỡ: người chơi ×1,15, quái ×1,6, Boss ×1,3 (đầu `config.ts`).
- Hit-stop chỉ khựng hình ảnh (không dừng `simTime`), chỉ **100 ms khi hạ Boss**; quái thường không hit-stop; chí mạng không hit-stop và không rung màn hình. Tàu vẫn di chuyển được trong lúc khựng.
- Nổ quái, Boss, đạn trúng làm theo phong cách Nova Drift (cầu lửa + sóng xung kích + tàn lửa; Boss thêm tro xám và chớp trắng toàn màn hình); số sát thương to/đậm theo mốc `sát thương / Atk thực tế`.

**Chưa chốt (giá trị tạm, chủ dự án chỉnh sau):**
- Base HP riêng của Boss: tạm dùng Base HP của Tròn (440), nhân bậc Boss ×16.
- Hệ số thời gian, level, độ khó trong trận, tỉ lệ rơi power-up, tốc độ quái, nhịp sinh quái, nội dung các "Bộ" quái ngoài Bộ 1.
- Thời gian bất tử sau khi bị đánh (1200 ms): tạm giữ.
- **Tỉ lệ phép bị động (tạm thời 20% cho cả nâng cấp và chọn mới khi còn kỹ năng chủ động):** giảm tỉ lệ tạm thời cho đến khi chủ dự án thêm toàn bộ kỹ năng.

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
               × (1 + upgradeDamageBonus) // cộng dồn từ nâng cấp & chọn 1/2
               × (1 + attrDamageBonus)    // cộng dồn từ thuộc tính
               × xN1 × xN2 × ... × xNn    // các dòng "Sát thương xN lần"

Atk thực tế    = Atk cơ bản × (1 + %tăng Atk)
```

- Ví dụ: Trợ thủ gốc 170%, nâng cấp +100% (`upgradeDamageBonus = 1`) và Bầy Đàn (×2.5) → 170% × 2 × 2,5 = 850%; hoặc Đạn Năng Lượng Lv5 (+20% nâng cấp, Volfram +80%) → 100% × 1,2 × 1,8 = 216%.
- Số sát thương nhảy lên và HP trên khối quái hiển thị **tối đa 4 ký tự**, dấu phẩy thập phân: `850`, `4k`, `8,5k`, `12k`, `1M`.

## 5. Giảm hồi chiêu (CDR) và soft lock

- `Cooldown thực tế = (Cooldown gốc + chỉnh giây) × (1 − CDR_thực(X)) × (1 + tổng làm chậm)`. `CDR_thực` và `X` (điểm hồi chiêu thô, luôn ≥ 0) dùng dạng phân số: `0.1 = 10%`. `X` là tổng % **giảm** hồi chiêu (`−N%`) cộng dồn từ mọi nguồn của **kỹ năng đó**. Trần cứng CDR thực: **0.9 (90%)**.
- Soft lock theo từng bậc 10% **CDR thực**. Hiệu suất đổi X sang CDR thực: 0→10%: 1,0 · 10→20%: 0,8 · 20→30%: 0,64 · 30→40%: 0,512 · 40→50%: 0,3584 · 50→60%: 0,2509 · 60→70%: 0,1505 · 70→80%: 0,0903 · 80→90%: 0,0542. Duyệt từng bậc, mỗi bậc tốn `0.1 / hiệu_suất` điểm X để đi hết 10% CDR thực; X còn dư nhân hiệu suất bậc hiện tại.
- **Mốc unit test bắt buộc** (X → CDR thực): 0.1→10% · 0.225→20% · 0.3813→30% · 0.5766→40% · 0.8556→50% · 1.2542→60% · 1.9185→70% · 3→79,77% · 3.0257→80% · ≥4.8711→90% (trần).
- Làm chậm (`"Hồi chiêu +N%"`, vd `+50%` → `0.5`, `+500%` → `5`) **tách riêng khỏi `X`**, cộng dồn khi có nhiều nguồn rồi nhân `(1 + tổng làm chậm)`, không qua soft lock và không triệt tiêu với `X`. Ví dụ: có `X = 0.2` (`CDR_thực = 18%`) và làm chậm `+500%` (`5`) → cooldown = `gốc × 0,82 × 6 = gốc × 4,92`.

## 6. Quái, hành vi và HP

### 6.1 Hành vi

- **Screen wrap** (quái không nhắm: Tam giác, Vuông): qua đáy thì vòng lại từ đỉnh (giữ x); ra mép trái/phải thì vòng sang mép đối diện. Khi được đưa lên đỉnh mà nằm trong vùng 110px sát mép trái/phải thì trôi nhẹ về giữa cho tới khi ra khỏi vùng (`centerDrift`).
- **Telegraph** (chỉ quái **nhắm mục tiêu**: Tròn, Máy bay giấy): trước khi lao/bám đuổi, quái khựng ~0,8s, đổi màu và phát sáng viền. Tam giác và Vuông **không có** telegraph, chỉ đi xuống ngay từ lúc xuất hiện.
- **Tăng tốc khi trật** (cộng tuyến tính theo số lần trật): quái nhắm +25% tốc độ gốc mỗi lần, cap ×1,5 (đạt cap ở lần 2); quái không nhắm +5% mỗi lần, cap ×1,25 (đạt cap ở lần 5).
- **Quái nhắm trật** (ra khỏi màn hình ở bất kỳ mép nào): xuất hiện lại ở mép trên (x ngẫu nhiên, ưu tiên chỗ trống), trượt xuống hàng chờ mới, báo hiệu rồi nhắm lại vị trí người chơi lúc đó (không lảng vảng/đứng chờ lại).
- **Quái không đè nhau**: hai quái quá gần thì bị đẩy nhẹ ra xa (không đổi pha/vận tốc); khi sinh/xuất hiện lại ưu tiên chỗ trống.

| Hình | Base HP | Hành vi |
|---|---|---|
| Tam giác | 350 | Đi thẳng đứng xuống ngay từ lúc xuất hiện (tốc độ `4,5`, không nhắm, không báo hiệu). |
| Vuông | 320 | Đi xuống theo quỹ đạo zic-zac ngang (tốc độ `4,5`, không nhắm, không báo hiệu). |
| Tròn | 440 | Trượt xuống hàng chờ, lảng vảng 5-7s → khựng 0,8s → khóa vị trí người chơi và lao xuống (nhắm). |
| Máy bay giấy | 250 | Trượt xuống hàng chờ, đứng yên 0,2s → khựng 0,8s → bay lượn bám đuổi liên tục tọa độ người chơi (nhắm). |

Bậc quái: Thường (màu gốc theo hình), Tinh anh (chỉ thêm outline tím neon #c084fc, số HP tím nhạt), Siêu cấp (chỉ thêm outline đỏ neon #ef4444, số HP đỏ nhạt), Boss. Đạn quái/Boss dùng tia sao 8 cánh + viền tối/sáng tương phản cao ở depth 14 để luôn nổi bật.

### 6.2 Công thức HP (tạm thời)

```
HP = BaseHP(hình) × BASE_HP_GLOBAL_MUL × Bậc × ĐộKhóMàn × Thời gian × Level
   × ĐộKhóTrongTrận × ĐộKhóBoss × (1 − %GiảmHP)
```

- `BASE_HP_GLOBAL_MUL` = 1. Bậc: Thường ×1, Tinh anh ×4, Siêu cấp ×8, Boss ×16. ĐộKhóMàn = 1,0 (Màn 1: Biển Ngân Hà).
- Thời gian = `1,25 ^ số phút đã chơi` (liên tục, đồng hồ trận dừng trong Boss Wave). Level = `1 + 0,05 × min(Lv, 100)`. ĐộKhóTrongTrận: trong **30s đầu** luôn là **0,5**; sau đó = `1 + 0,25 × số Boss đã qua`. ĐộKhóBoss = 1,0 (chỉ trong Boss Wave, áp cho cả quái và Boss). Đã loại bỏ hoàn toàn hệ số Endless trong HP. %GiảmHP cap 90%.
- `Math.round`, tối thiểu 1. Ví dụ Tròn thường: phút 0 Lv1 = 231; phút 3 Lv12 = 1.375; phút 6 Lv22 sau 1 Boss ≈ 4.406; phút 9 Lv32 sau 2 Boss ≈ 12.785. Boss phút 3 Lv12 = 22.000.

### 6.3 Sát thương quái gây ra

```
Sát thương nhận = Gốc(va chạm 30 / đạn 20) × ĐộKhóTrongTrận × HệSốSátThươngQuái
                  × (Boss Wave và là va chạm: ×2) × (1 − %giảmSátThương)
Sau đó chặn tối đa 49% HP tối đa người chơi cho một đòn.
```

- Hệ số riêng từng hình quái đặt trong `data/enemies.ts`. Đạn quái/Boss gốc = 20 và không ×2 khi Boss Wave.
- `%né`: nếu né thì không nhận sát thương và quái **không** chết khi va chạm.
- Bất tử sau khi bị đánh: tạm 1200 ms (`ctx.simTime`).

## 7. Spawner 3 tầng (đồng hồ trận chạy liên tục)

Cài ở `SpawnSystem.ts`; dữ liệu ở `data/waves.ts` và `data/stages.ts`.
- **Tầng 1, Túi ngẫu nhiên (Enemy Bag):** quái gom thành Bộ (`0–2p`, `2–3p`, `3–6p`, `6–9p`); bốc ngẫu nhiên từng con, hết túi tự nạp lại. Bộ 1 (0p–2p): Tròn ×3, Tam giác ×2, Vuông ×1.
- **Tầng 2, Format Wave** (đội hình định kỳ như game bắn ruồi): đồng hồ trận **vẫn chạy**; quái Format Wave **giữ screen wrap** và **vượt giới hạn quái tối đa** thông thường; hồi chiêu **45s** chỉ bắt đầu tính **sau khi đội hình thả xong**.
- **Tầng 3, Boss Wave:** chạm mốc **mỗi 3 phút (3p, 6p, 9p)** thì **đồng hồ trận dừng hoàn toàn**, ngừng bốc túi, quái cũ trôi ra rìa biến mất. Xuất hiện Boss + tối đa **4** quái cận vệ. Hạ sạch cận vệ + Boss thì đồng hồ chạy tiếp; hạ Boss phút 9 ở chế độ Thường → Chiến thắng (Vô tận quay vòng mỗi 3p không kết thúc). Boss rơi 2 hạt EXP lớn kèm 10 hạt nhỏ.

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
- Lên cấp: đóng băng toàn bộ hạt, hiện bảng 3 thẻ; EXP dư cộng sang thanh mới. `% hiệu suất EXP` nhân vào EXP nhận (ở **Lv 1** cộng thêm **+300% hiệu suất EXP**, tổng ×4).

### 8.2 EXP cần để lên cấp (Lv → Lv+1), `floor` ở phần nhân hệ số

| Chặng | Phạm vi Lv | Công thức |
|---|---|---|
| 1 | 1 → 24 | `30 + 10·Lv` |
| 2 | 25 → 49 | `300 + 20·(Lv−25) + floor(0.15·(Lv−25)²)` |
| 3 | 50 → 74 | `820 + 35·(Lv−50) + floor(0.3·(Lv−50)²)` |
| 4 | 75 → 99 | `1800 + 65·(Lv−75) + floor(0.6·(Lv−75)²)` |
| 5 | 100+ | `3800 + 160·(Lv−100) + floor(2·(Lv−100)²)` |

- **Mốc kiểm** (unit test): 1→2 = 40; 10→11 = 130; 24→25 = 270; 25→26 = 300; 40→41 = 633; 50→51 = 820; 65→66 = 1412; 75→76 = 1800; 99→100 = 3705; 100→101 = 3800; 110→111 = 5600; 120→121 = 7800.
- Lv 1–99: mỗi cấp chọn 1/3 thẻ kỹ năng/bị động/nâng cấp chính. Lv 100+ (làm sau): mỗi cấp chọn 1/3 **buff bị động nhỏ** cộng dồn vô hạn. Chạm `LEVEL_CAP_TEMP` (60): ngừng lên cấp (thanh EXP không tiếp tục).

### 8.3 Power-up mới (hiếm hơn hẳn; tỉ lệ rơi tạm đặt trong `config.ts`)
| Loại | Hiệu ứng |
|---|---|
| Hồi máu | Hồi **30 HP** |
| Tăng tấn công | **+40% Atk** và **−15% hồi chiêu** (cộng vào X thô) trong **10s** |
| Bất tử | Bất tử **10s** |

Mọi thời lượng dùng `ctx.simTime`.

## 9. Kỹ năng
Xem `docs/SKILLS.md` (chỉ đọc khi làm GĐ5 hoặc sửa kỹ năng).

## 10. Thành tựu
- Giữ key `STORAGE_KEYS.ACHIEVEMENTS` và `STORAGE_KEYS.ACH_STATS`; xóa 4 thành tựu cũ (`score_500`, `untouchable`, `shield_master`, `hard_300`) và `dodge_master`, giữ `first_kill`, `kills_100`, `boss_slayer`, `collector` cùng 7 thành tựu roguelite (`kills_1000`, `level_10`, `level_25`, `milestone_master`, `survivor_4m`, `no_hit_boss`, `victory_first`) — tổng **11 thành tựu**.

## 11. Dev Mode (bật trong Cài đặt)
Công cụ: **bất tử**, **lên cấp ngay**, **thêm kỹ năng ở cấp chỉ định**, **nhảy tới phút N**, **gọi Boss**, **cộng điểm hồi chiêu thô** (và các chỉ số thô khác). Chỉ số không-thô (như `damageBonus`) không cộng được. Lưu cờ bật/tắt qua `src/core/storage.ts` (key mới, không đụng key cũ).

## 11b. Font chữ (quyết định 23)
- D-DIN **chỉ cho số**: số sát thương (`DDIN` 700), HP trên khối quái (`DDINCondensed` 700), số trong HUD DOM (`DDIN`). Barlow (Medium/SemiBold/Bold) cho mọi chữ còn lại. D-DIN không có dấu tiếng Việt.
- `GameText` là font ghép khai báo trong `src/style.css`: chữ số và `% + × /` lấy từ D-DIN (`unicode-range`), ký tự khác từ Barlow; dùng được cho cả DOM lẫn Phaser `Text`. Phải khai báo đủ cả hai face (Barlow trước, D-DIN chỉ số sau) cho **mỗi** weight dùng (400-700), vì trình duyệt chọn weight trước rồi mới xét unicode-range.
- File ở `public/fonts/` (giữ nguyên tên và định dạng theo OFL, kèm file giấy phép). Chữ mới dùng `GAME_CONFIG.FONT.TEXT` hoặc `var(--font-ui)` / `var(--font-number)`. `BootScene` chờ nạp font (có timeout) rồi mới tạo texture.

## 12. Các giai đoạn còn lại

Trạng thái và checklist nằm ở `docs/STATE.md`. Mỗi giai đoạn một lượt nhỏ, chạy được. Mọi số ở `config.ts`; logic mới ở `systems/` (có `reset()`); thời gian theo `ctx.simTime`; dùng pool.

- **GĐ4 EXP, cấp độ, thẻ (khung):** `ExpOrbSystem.ts` (3 loại, bay 2 nhịp, gộp hạt >50, pitch tăng, micro-pulse); thanh EXP; time-stop khi lên cấp; màn chọn 3 thẻ (50-50 đã có/mới, không trùng); pool chọn thuộc tính riêng; cap Lv35. Dùng 1 kỹ năng mẫu để kiểm khung. *Xong khi:* lên cấp dừng game đúng, chọn thẻ hoạt động, hạt không vượt 50.
- **GĐ5 Kỹ năng thật:** `SkillSystem.ts` + `data/skills.ts`; mỗi kỹ năng một lượt, thứ tự đề xuất: Đạn Năng Lượng → Đạn bắn tỉa → Sốc Điện → Bom lửa → Trợ thủ → Hạt năng lượng. Mỗi kỹ năng: dữ liệu (gốc, từng cấp, thuộc tính), hành vi, hồi chiêu riêng theo X, `damageBonus`, hiệu ứng. **Trước khi code mỗi kỹ năng, hỏi chủ dự án các điểm ⚠ trong `SKILLS.md`.** *Xong khi:* từng kỹ năng chạy từ Lv1 đến cấp thuộc tính, mỗi lựa chọn thuộc tính test được.
- **Juice-2:** bloom neon đã đưa lên làm sớm; chỉnh âm lượng tách 3 mức (Tổng / Nhạc nền / SFX) trong Cài đặt, làm hạt EXP nhạt hơn để dịu mắt, phân tầng âm trúng/chết theo cỡ sát thương & bậc quái (không làm âm riêng cho chí mạng và không làm quang sai màu theo yêu cầu chủ dự án), thêm âm thanh biến thiên cao độ + hiệu ứng hình ảnh/rung nhẹ cho cả 6 kỹ năng thật, thêm mốc cỡ số thứ 4 (`damageRatio > 10`). *Xong khi:* bloom và 3 thanh âm lượng hoạt động ổn, hạt EXP dịu hơn, âm và hình ảnh 6 chiêu rõ ràng, chủ dự án xác nhận.
- **GĐ6 Hoàn thiện:** 3 power-up mới (§8.3), Pause 2 tab, Dev Mode (§11), màn kết thúc, 11 thành tựu (§10), Hangar 6 tàu (Lv2 + ×1,1 ST), +300% EXP ở Lv1, màn chọn màn (Màn 1: Biển Ngân Hà + kỷ lục) & chế độ Vô tận mở sau lần thắng đầu.
- **Sau cùng:** Overlevel Lv100+ (buff bị động vô hạn), Chúc phúc, Di vật, bỏ `LEVEL_CAP_TEMP`, các kỹ năng còn lại, thêm màn chơi mới.

## 13. Rủi ro chung
- `GameScene.ts` dễ phình: chỉ điều phối, logic vào system.
- Hiệu năng: nhiều đạn, hạt, số nhảy cùng lúc, bắt buộc pool, không tạo tween theo từng va chạm.
- Scale sát thương: 450% × Atk 100 so với Tròn 400 HP, cần chốt scale trước khi cân bằng HP; mọi con số ở `config.ts`.
- Không bao giờ đổi tên key `localStorage` đã có (mất thành tựu của người chơi).

# DESIGN: thiết kế game roguelite SpaceShooterTS

Đọc khi làm gameplay, cân bằng, quái, spawner, EXP/thẻ, hiệu ứng. File này giữ **quyết định và quy tắc thiết kế hiện hành**. Công thức nằm ở `src/game/formulas.ts` (có test), số cân bằng ở `src/config.ts`, dữ liệu kỹ năng ở `src/data/skills.ts`, dữ liệu quái/đợt ở `src/data/enemies.ts` và `src/data/waves.ts`.

- Quyết định ở §2 là của chủ dự án (Trần Huy Hoàng): **không tự đổi, hỏi trước**. Khi một quyết định đổi, sửa tại chỗ và ghi bản cũ vào `docs/archive/decisions.md` (`AGENTS.md` mục 3).
- Số mục (§6.1, §7, §8, §9) được giữ để khớp comment tham chiếu trong code. Chi tiết 18 kỹ năng nằm ở `docs/SKILLS.md`; trạng thái việc nằm ở `docs/STATE.md`.

## 1. Định hướng

- Thể loại: **Shoot 'em up dọc kết hợp Roguelite sinh tồn** (720×1280), phong cách Neon Vector (glow/bloom, mảnh vỡ vector), lấy cảm hứng Nova Drift.
- Vòng lặp: di chuyển bắn khối hình học → nhặt hạt EXP → lên cấp thì **dừng game** chọn 1/3 thẻ → sống sót qua các mốc thời gian và hạ **Boss Wave**.
- Người chơi chọn 1 trong **8 chiến cơ** ở menu chính để vào trận với **Lv2 kỹ năng tương ứng** (kèm **×1,1 sát thương** kỹ năng đó); HUD thời gian/HP/EXP ẩn ngoài trận.
- Game **lạm phát sức mạnh nhanh**, nên mọi số cân bằng đặt trong `src/config.ts`.

## 2. Các quyết định đã chốt

| # | Quyết định |
|---|---|
| 1 | Lõi roguelite sinh tồn, luôn tự động bắn. |
| 2 | Chọn 8 chiến cơ tại menu chính (Lv2 + ×1,1 ST) và màn chọn màn (Màn 1: Biển Ngân Hà, Màn 2: Ánh Sao Trôi, kèm kỷ lục + chế độ Vô tận). Giữ 12 thành tựu roguelite (§10). |
| 3 | Mỗi chiến cơ khởi đầu với **Lv2** của kỹ năng tương ứng và **×1,1 sát thương** kỹ năng đó. Ở **2 cấp đầu (Lv 1–2)** nhận thêm **+200% hiệu suất EXP**. Không giới hạn số kỹ năng cầm cùng lúc. |
| 4 | "%sát thương" tách thành **2 biến riêng**: nâng cấp (`upgradeDamageBonus`) và thuộc tính (`attrDamageBonus`), rồi nhân nhau: `Bội số gốc × (1 + upgradeDamageBonus) × (1 + attrDamageBonus)`. Các dòng "xN lần" **nhân tiếp** theo §4. |
| 5 | Hồi chiêu: mỗi kỹ năng có **điểm hồi chiêu thô X riêng** (nâng cấp giảm hồi chiêu của nó + nguồn chung, luôn ≥ 0 và qua soft lock, §5). Dòng "Hồi chiêu gốc ±Ns" chỉnh trực tiếp thời gian gốc, không qua X. |
| 6 | Va chạm: quái tự chết khi gây sát thương hoặc bị Khiên chặn (né/bất tử thì không chết). |
| 7 | Thẻ chọn khi lên cấp: 3 thẻ ngẫu nhiên, **không trùng trong 3 lựa chọn**; tỉ lệ: **40% thẻ đã có** (nâng cấp) và **60% thẻ mới** (gồm kỹ năng chủ động và bị động; **tối đa 1 phép bị động mỗi lần lên cấp**, trừ khi hết kỹ năng chủ động). Khi chọn thẻ **đã có**, tính tổng cấp độ hiện tại của các thẻ hợp lệ còn lại trong pool nâng cấp và chia trọng số theo cấp độ hiện tại (`cấp / tổng cấp`). |
| 8 | **Max Level 100**, cộng thêm **Overlevel tối đa +25** (Lv 101–125, hiển thị `LV 100 +N`). Cấp vượt quá chỉ rút 6 kỹ năng bị động vượt cấp riêng biệt với 6 bị động thường (§8.2). |
| 9 | Đủ cấp mở thuộc tính: thẻ **nổi bật**; chọn sẽ mở bảng **3 tab thuộc tính** phía trên + khung chi tiết phía dưới (buff xanh lá, debuff đỏ) và nút **Xác nhận**. |
| 10 | Màn 1 (9 phút, ×1,0): Boss mỗi **3 phút** (**3p, 6p, 9p**). Màn 2: Ánh Sao Trôi (12 phút, ×1,5): Boss mỗi **4 phút** (**4p, 8p, 12p**), mở khóa khi thắng Màn 1 hoặc bật Dev Mode. Thắng Boss cuối → **Chiến thắng** và mở **Vô tận** cho màn đó. |
| 11 | Màn chơi **tự đặt hệ số độ khó**; không có selector độ khó. |
| 12 | Base HP: **Tròn 440, Tam giác 350, Vuông 320, Máy bay giấy 250, Hình chữ nhật 900**. Boss dùng **Base HP riêng = 6.000**. |
| 13 | Chế độ **Vô tận** mở sau lần thắng đầu của màn; **Overlevel (+25)** kích hoạt từ Lv 101. Chúc phúc, Di vật làm **sau cùng**. |
| 14 | Hạt năng lượng: màu vàng, **thời lượng 0,75s** (mờ dần 0,1s khi tắt), xuyên địch (mỗi mục tiêu 1 lần), bắn chuỗi ngắt nhịp 0,1s. |
| 15 | Sốc Điện hồi chiêu gốc = 2s. Phạm vi hiện tại: **18 kỹ năng chủ động** (`docs/SKILLS.md`). |
| 16 | `data/skills.ts` tổ chức theo dạng dữ liệu để dễ mở rộng kỹ năng mới mà không phải sửa lõi. |
| 17 | Có **Dev Mode** bật trong Cài đặt (§11). |
| 18 | Có **6 power-up hiếm** (§8.3). |
| 19 | Menu tạm dừng ghi **tất cả chỉ số**, **tổng sát thương từng kỹ năng** (gồm overkill) và danh sách đã nâng cấp (gồm bị động thường & vượt cấp). Màn kết thúc trận (Thua/Chiến thắng) cũng hiển thị bảng tổng sát thương kỹ năng sắp xếp giảm dần. |
| 20 | **Đạn Năng Lượng Lv6 và Lv7** mỗi cấp là **chọn 1 trong 2**: "Số lượng +1" hoặc "Sát thương +100%". |
| 21 | Thuộc tính ghi "Hồi chiêu +N%" (làm chậm) **tách riêng khỏi điểm hồi chiêu thô X**: cộng dồn vào hệ số làm chậm rồi nhân `(1 + tổng làm chậm)`, không qua soft lock (§5). |
| 22 | **Mọi tăng trưởng "xN lần" hoặc theo số lượng/số lần đều là tuyến tính** (`1 + (k−1) × n`), trừ khi chỉ rõ. Mỗi "xN lần sát thương" trong một nâng cấp là một thừa số duy nhất. |
| 23 | **Font chữ**: **D-DIN** chỉ cho số; **Barlow** cho mọi chữ còn lại (đủ dấu tiếng Việt, §11b). |
| 24 | **Hiệu ứng đồ họa Nova Drift**: trauma shake, mảnh vỡ vector, VFX budget, nền tự dịu trong trận + parallax, dư ảnh tàu, telegraph/CC quái, đuôi đạn/cuồng nộ Boss, bloom/sóng bẻ cong/vignette Phaser 4 WebGL, toggle **Hiệu ứng nâng cao** (`Cao / Tiết kiệm`). |
| 25 | **Kỹ năng bị động & Boss Wave**: 6 bị động thường (thẻ mới trắng xanh dương, nâng cấp trắng xanh lá) + 6 bị động vượt cấp (thẻ vàng–tím). Cận vệ Boss Wave đều là Tinh Anh và không biến mất. |

**Quyết định bổ sung:**
- Trần né 70%, trần giảm sát thương nhận 80% (`STATS.MAX_*`). Né dùng cộng thô + trần. Sát thương nhận và gây ra làm tròn, tối thiểu 1.
- Né thành công cho bất tử nhấp nháy 600 ms (`PLAYER.DODGE_INVINCIBLE_MS`).
- Kích cỡ: người chơi ×1,15, quái ×1,6, Boss ×1,3 (`src/config.ts`).
- Hit-stop chỉ khựng hình ảnh (không dừng `simTime`), **100 ms khi hạ Boss**; tàu vẫn di chuyển được trong lúc khựng.
- **Boss miễn nhiễm mọi hiệu ứng khống chế** (bất động, làm chậm).
- Giãn cách chuỗi mặc định của mọi kỹ năng/thuộc tính bắn theo chuỗi là **0,1s** (`100 ms`, hết chuỗi mới tính hồi chiêu), trừ khi mục kỹ năng/thuộc tính ghi rõ số khác (`docs/SKILLS.md`).
- Nền menu giữ nguyên độ sáng, chỉ tự dịu xuống khi vào trận.

**Giá trị tạm (chỉnh trong `src/config.ts` khi cân bằng):**
- Base HP riêng của Boss: 6.000; tỉ lệ rơi power-up, tốc độ quái, nhịp sinh quái, nội dung các túi quái.
- Thời gian bất tử sau khi bị đánh: 1200 ms.

## 3. Chỉ số cơ bản

| Chỉ số | Giá trị đầu |
|---|---|
| HP | 100 |
| Atk | 100 |
| % tăng sát thương | 0% |
| % chí mạng | 5% |
| % sát thương chí mạng | 50% (chí mạng = ×1,5) |
| % giảm HP kẻ địch | 0% |
| % hiệu suất EXP | 0% |
| % giảm sát thương nhận | 0% |
| % né | 5% |

- `Atk thực tế = Atk cơ bản × (1 + %tăng Atk)`. Trong menu tạm dừng, bấm vào `Atk` để xem phần Atk cộng thêm.
- Né và hồi chiêu cộng dồn thô từ mọi nguồn; trần cứng đặt trong `src/config.ts`.

## 4. Công thức sát thương

```
Sát thương = Bội số thực tế × Atk thực tế × (1 + %tăng sát thương) × (nếu chí mạng: 1 + %sát thương chí mạng)

Bội số thực tế = Bội số gốc của kỹ năng
               × (1 + upgradeDamageBonus) // nâng cấp & chọn 1/2
               × (1 + attrDamageBonus)    // thuộc tính
               × xN1 × xN2 × ... × xNn    // các dòng "Sát thương xN lần"

Atk thực tế    = Atk cơ bản × (1 + %tăng Atk)
```

- Số sát thương nhảy lên và HP trên khối quái hiển thị **tối đa 4 ký tự**, dấu phẩy thập phân (`850`, `4k`, `8,5k`, `12k`, `1M`). Thời lượng hiển thị số sát thương gốc 600 ms, cứ mỗi 2 Lv giảm 1% (tối đa giảm 30%).
- **Bộ đếm tổng sát thương kỹ năng**: cộng dồn mọi đòn từ `DamageSystem.hitEnemy`/`hitBoss` theo kỹ năng đang thực thi (tính cả overkill).

## 5. Giảm hồi chiêu (CDR) và soft lock

- `Cooldown thực tế = (Cooldown gốc + chỉnh giây) × (1 − CDR_thực(X)) × (1 + tổng làm chậm)`. `CDR_thực` và `X` dùng dạng phân số (`0.1 = 10%`). Trần cứng CDR thực: **0.9 (90%)**.
- Soft lock theo từng bậc 10% **CDR thực**. Hiệu suất đổi X sang CDR thực: `0→10%: 1,0` · `10→20%: 0,8` · `20→30%: 0,64` · `30→40%: 0,512` · `40→50%: 0,3584` · `50→60%: 0,2509` · `60→70%: 0,1505` · `70→80%: 0,0903` · `80→90%: 0,0542`.
- Mốc test chuẩn (`X → CDR thực`): `0.1→10%` · `0.225→20%` · `0.3813→30%` · `0.5766→40%` · `0.8556→50%` · `1.2542→60%` · `1.9185→70%` · `3→79,77%` · `3.0257→80%` · `≥4.8711→90%`.
- Làm chậm (`cooldownSlow`, vd `+50%` → `0.5`) tách riêng khỏi `X`, cộng dồn khi có nhiều nguồn rồi nhân `(1 + tổng làm chậm)`.

## 6. Quái, hành vi và HP

### 6.1 Hành vi

- **Screen wrap** (quái không nhắm: Tam giác, Vuông, Hình chữ nhật): qua đáy vòng lại từ đỉnh; ra mép trái/phải vòng sang mép đối diện. Sát mép 110px thì trôi nhẹ về giữa (`centerDrift`).
- **Telegraph** (chỉ quái nhắm: Tròn, Máy bay giấy): khựng ~0,8s, đổi màu và phát sáng viền trước khi lao/bám đuổi.
- **Tăng tốc khi trật** (cộng tuyến tính): quái nhắm +25%/lần (cap ×1,5); quái không nhắm +5%/lần (cap ×1,25).
- **Quái nhắm trật**: xuất hiện lại ở mép trên (ưu tiên chỗ trống), trượt xuống hàng chờ, báo hiệu rồi nhắm lại.
- **Đẩy tách quái**: hai quái quá gần bị đẩy nhẹ ra xa; riêng **Hình chữ nhật** bỏ qua đẩy tách để các quái khác xuyên qua.

| Hình | Base HP | Hành vi |
|---|---|---|
| Tam giác | 350 | Đi thẳng đứng xuống (tốc độ `4,5`, không nhắm, không telegraph). |
| Vuông | 320 | Đi xuống zic-zac ngang (tốc độ `4,5`, không nhắm, không telegraph). |
| Hình chữ nhật | 900 | Đi thẳng xuống (`3,5`) rồi dừng giữa map làm tường chắn; Boss Wave tự trôi xuống dọn bàn. |
| Tròn | 440 | Hàng chờ → lảng vảng 5–7s → telegraph 0,8s → khóa vị trí và lao xuống. |
| Máy bay giấy | 250 | Hàng chờ → đứng yên 0,2s → telegraph 0,8s → bám đuổi liên tục. |

Bậc quái: Thường (màu gốc), Tinh anh (viền tím `#c084fc`), Siêu cấp (viền đỏ `#ef4444`), Boss. Đạn quái/Boss dùng tia sao 8 cánh tương phản cao ở depth 14.

### 6.2 Công thức HP

```
HP = BaseHP × Bậc × (0,8 + ĐộKhóMàn / 5) × Thời gian × Level
   × ĐộKhóTrongTrận × ĐộKhóBoss × (1 − %GiảmHP)
```

- Quái dùng BaseHP theo hình, Boss dùng BaseHP riêng **6.000**. Bậc: Thường ×1, Tinh anh ×2,5, Siêu cấp ×5.
- ĐộKhóMàn: `1,0` (Màn 1), `1,5` (Màn 2).
- Thời gian: `0,23 × (0,9 + ĐộKhóMàn / 10) × số phút + (1,09 + ĐộKhóMàn / 50) ^ số phút` (đồng hồ trận dừng trong Boss Wave).
- Level: `1 + (0,03 + ĐộKhóMàn / 100) × min(Lv, 100)`.
- ĐộKhóTrongTrận: 10s đầu là `0,5`; sau đó `1 + 0,2 × số Boss đã qua`. `%GiảmHP` cap 90%.

### 6.3 Sát thương quái gây ra

```
Sát thương nhận = Gốc(va chạm 20 / đạn 15) × ĐộKhóTrongTrận × HệSốSátThươngQuái
                  × (Boss Wave và là va chạm: ×2) × (1 − %giảmSátThương)
Chặn tối đa 49% HP tối đa người chơi cho một đòn.
```

- Hệ số riêng từng hình đặt trong `src/data/enemies.ts`. Bất tử sau khi bị đánh: 1200 ms (`ctx.simTime`).

## 7. Spawner 3 tầng

Cài ở `SpawnSystem.ts`; dữ liệu ở `src/data/waves.ts` và `src/data/stages.ts`.
- **Tầng 1, Túi ngẫu nhiên**: tách riêng theo màn (`getStageEnemyBags`). Màn 2 không có Vuông, thả Hình chữ nhật từ phút 4 và giảm mạnh Tinh anh / Siêu cấp. Nhịp thả: 0–4 quái 250ms, 5–7 quái 1000ms, 8–11 quái 1500ms, 12–18 quái 2500ms.
- **Tầng 2, Format Wave**: đồng hồ trận vẫn chạy; quái đội hình giữ screen wrap và vượt giới hạn quái thường; hồi chiêu 45s tính sau khi thả xong.
- **Tầng 3, Boss Wave**: Màn 1 (`3p, 6p, 9p`), Màn 2 (`4p, 8p, 12p`). Đồng hồ trận dừng, ngừng bốc túi, quái cũ trôi ra rìa. Xuất hiện Boss + tối đa 4 cận vệ Tinh Anh. Hạ Boss cuối ở chế độ Thường → Chiến thắng và mở Vô tận.

## 8. EXP, cấp độ, Overlevel, thẻ, power-up

### 8.1 Hạt EXP & EXP độ khó ẩn

| Hạt | EXP | Nguồn |
|---|---|---|
| Nhỏ (Cyan) | 10 | Mọi quái thường |
| Trung (Vàng) | 50 | Tinh anh rơi 1, Siêu cấp rơi 2 |
| Lớn (Tím/đỏ) | 250 | Boss rơi 2 (kèm 10 hạt nhỏ) |

- Quỹ đạo 2 nhịp (0,25s văng giảm tốc → hút cong vào tàu). Giới hạn 50 hạt; vượt thì cộng dồn vào hạt gần nhất.
- `EXP nhận = round(EXP gốc × (1 + % hiệu suất EXP) × (1 + EXP độ khó ẩn))`.
- `% hiệu suất EXP` gồm: nguồn chỉ số chung + **+200%** ở 2 cấp đầu (Lv 1–2) + **+50%** khi bật power-up EXP.
- **Biến ẩn EXP độ khó** (không cộng vào `% hiệu suất EXP` hiển thị): từ mốc độ khó `1,0`, cứ mỗi `+0,5` độ khó tăng thêm `+10%` EXP nhận được (`Màn 1 = +0%`, `Màn 2 = +10%`).

### 8.2 EXP cần để lên cấp & Overlevel (+25)

| Chặng | Phạm vi Lv | Công thức |
|---|---|---|
| 1 | 1 → 24 | `20 + 15·Lv` |
| 2 | 25 → 49 | `395 + 18·(Lv−25)` |
| 3 | 50 → 74 | `845 + 19·(Lv−50)` |
| 4 | 75 → 99 | `1320 + 21·(Lv−75)` |
| 5 | 100 → 124 | `2000 + 50·(Lv−100)` |

- **Lv 1–100**: chọn 1/3 thẻ kỹ năng chủ động / bị động thường.
- **Overlevel (Lv 101–125, hiển thị `LV 100 +1` → `LV 100 +25 MAX`)**: tối đa 25 cấp vượt quá, chỉ rút 3 thẻ không trùng từ **6 kỹ năng bị động vượt cấp** (tách biệt hoàn toàn với 6 bị động thường, tỉ lệ 40% đã có theo trọng số cấp / 60% mới):

| Bị động gốc | Bị động vượt cấp (Lv 101–125) |
|---|---|
| Tăng tấn công: `+5%` (Max 5) | `+2%` Tấn công (Max **10**) |
| Tăng chí mạng: `+5%` (Max 4) | `+2%` Tỉ lệ chí mạng (Max **8**) |
| Tăng máu: `+25 HP` (Max 4) | `+7 HP` tối đa (Max **8**) |
| Tăng ST chí mạng: `+10%` (Max 4) | `+3%` ST chí mạng (Max **8**) |
| Tăng né: `+5%` (Max 3) | `+2%` Tỉ lệ né (Max **6**) |
| Giảm hồi chiêu: `+4%` (Max 5) | `+1%` Giảm hồi chiêu (Max **10**) |

### 8.3 Power-up (hiếm, tỉ lệ đều 1/6 mỗi loại)

| Loại | Hiệu ứng |
|---|---|
| Hồi máu | Hồi **30 HP** |
| Giảm hồi chiêu | **−40% hồi chiêu** (`+0.4` vào X thô qua soft lock) trong **10s** |
| Tăng tấn công | **+50% Atk** trong **10s** |
| Chí mạng | **+30% tỉ lệ chí mạng** và **+60% ST chí mạng** trong **10s** |
| Hiệu suất EXP | **+50% hiệu suất EXP** trong **10s** |
| Bất tử | Bất tử **10s** |

Mọi thời lượng dùng `ctx.simTime`. Khác loại chạy song song; nhặt trùng loại đang bật sẽ làm mới lại 10s.

## 9. Kỹ năng
Xem `docs/SKILLS.md`.

## 10. Thành tựu
- **12 thành tựu** roguelite (`first_kill`, `kills_100`, `kills_1000`, `boss_slayer`, `collector`, `level_10`, `level_25`, `milestone_master`, `survivor_4m`, `no_hit_boss`, `victory_first`, `relax_menu` — ở menu 180s liên tục).

## 11. Dev Mode (bật trong Cài đặt)
Công cụ: **bất tử**, **không lên cấp** (chặn EXP nhặt được, nút +1 cấp vẫn hoạt động), **lên cấp ngay** (tới trần 125), **thêm kỹ năng ở cấp chỉ định**, **nhảy tới phút N**, **gọi Boss**, **cộng giảm hồi chiêu (+20%)** và các chỉ số thô khác.

## 11b. Font chữ
- D-DIN **chỉ cho số** (`DDIN`, `DDINCondensed`); Barlow cho mọi chữ còn lại. `GameText` là font ghép khai báo trong `src/style.css` (chữ số và `% + × /` lấy từ D-DIN, ký tự khác từ Barlow). File ở `public/fonts/` kèm giấy phép OFL.

## 12. Còn lại
- **Sau cùng:** Chúc phúc, Di vật, thêm màn chơi mới.

## 13. Rủi ro chung
- `GameScene.ts` dễ phình: chỉ điều phối, logic vào system.
- Hiệu năng: nhiều đạn, hạt, số nhảy cùng lúc → bắt buộc pool, không cấp phát trong `update`.
- Không đổi tên key `localStorage` đã có.

# STATE: trạng thái dự án

Luôn đọc sau `AGENTS.md`. **Sửa tại chỗ**: một việc chỉ có một mục, đổi trạng thái hoặc đánh dấu bước ngay trên dòng đó, không thêm dòng "đã đổi thành". Cập nhật lần cuối: 2026-12-03 (Copilot).

Trạng thái: `CHƯA LÀM` · `CHỜ DUYỆT` (kế hoạch chờ chủ dự án) · `ĐANG LÀM` · `CHỜ TEST` (code xong, chờ chủ dự án test) · `XONG` (chủ dự án đã test).
Bước: `[ ]` chưa làm · `[~]` đang sửa file của bước này · `[x]` xong. Mỗi bước là một file hoặc một thay đổi nhỏ.

| Giai đoạn | Trạng thái |
|---|---|
| GĐ0 Dọn lõi cũ | XONG |
| GĐ1 Chỉ số và công thức thuần | XONG |
| GĐ2 Quái mới, HP, hiển thị số | XONG |
| Juice-1 Cảm giác đã tay đợt 1 (gồm bloom neon, đồ họa Nova Drift) | XONG |
| GĐ3 Spawner 3 tầng và Boss Wave | XONG |
| GĐ4 EXP, cấp độ, màn chọn thẻ | XONG |
| GĐ5 Kỹ năng thật | ĐANG LÀM (xem dưới) |
| Juice-2 Cảm giác đã tay đợt 2 | CHƯA LÀM |
| GĐ6 Power-up, menu tạm dừng, Dev Mode, màn kết thúc, thành tựu, tài liệu | CHƯA LÀM |
| Sau cùng (Endless, Overlevel, Chúc phúc, Di vật, tàu) | CHƯA LÀM |

## Việc đang mở

### GĐ5: Kỹ năng thật (ĐANG LÀM)
Cập nhật: 2026-12-02 (Claude)
Bước tiếp theo: A5 (`SkillSystem.ts` mới, `PlayerSystem.isFireHeld`, callback đổi kỹ năng ở `LevelUpSystem`, nối `GameScene`).
Mục tiêu: thay đạn tạm bằng 6 kỹ năng thật (`docs/SKILLS.md`), mỗi kỹ năng một lượt, thứ tự: Đạn Năng Lượng → Đạn Bắn Tỉa → Sốc Điện → Bom Lửa → Trợ Thủ → Hạt Năng Lượng. Trước khi code mỗi kỹ năng, hỏi các điểm còn mơ hồ của nó.
Kiến trúc đề xuất (khung hiện có: `ctx.ownedSkills`, `CardSystem`, `LevelUpSystem` giữ nguyên):
- `data/skills.ts`: thêm hiệu ứng có cấu trúc cho từng cấp/thuộc tính (damageBonus, thừa số xN, số lượng, điểm hồi chiêu thô X, chỉnh hồi chiêu gốc, kích cỡ/phạm vi/thời lượng/tốc độ); `desc` giữ làm chữ hiển thị.
- `formulas.ts` (+test): `resolveSkillStats(spec, state)` hàm thuần ra bội số thực tế (§4, mục 4 và 22), số lượng, hồi chiêu (qua `calculateCooldown`).
- `systems/DamageSystem.ts` (mới): gom phần tính sát thương, số nhảy, trừ HP quái/Boss, hiệu ứng chết, rơi hạt EXP đang nằm trong `CollisionSystem.onBulletHitEnemy/Boss`, để đạn, nổ AoE, tia, DoT dùng chung.
- `systems/SkillSystem.ts` (mới): hồi chiêu theo `ctx.simTime`, gọi hành vi từng kỹ năng, tính lại chỉ số khi chọn thẻ, có `reset()`. Hành vi mỗi kỹ năng ở `systems/skills/<tên>.ts` (pool riêng, không cấp phát trong `update`).
- Dọn đồ tạm: `PlayerSystem.fireBullet`, `CardSystem.getTempEnergyMultiplier`, `CollisionTargets.getBulletMultiplier`, `BULLET.TEMP_SKILL_MULTIPLIER`.
Giả định mặc định: mọi kỹ năng chỉ bắn khi `autoFire` bật hoặc đang giữ bắn (như đạn hiện tại); nguồn hồi chiêu chung (power-up) để GĐ6.
- [x] A1. `types.ts`, `data/skills.ts`: kiểu `SkillEffect` (tùy chọn) gắn vào `SkillLevelDef`/`SkillAttrOption`; chưa điền dữ liệu (mỗi kỹ năng điền ở lượt của nó)
- [x] A2. `formulas.ts`: `resolveSkillStats` (bội số thực tế, số lượng, hồi chiêu, hệ số kích cỡ/phạm vi/tốc độ, tập id thuộc tính đã chọn)
- [x] A3. `formulas.test.ts`: test `resolveSkillStats`
- [x] A4. `DamageSystem.ts` (mới) + `CollisionSystem.ts` dùng lại, `GameScene.ts` nối callback
- [~] A5. `SkillSystem.ts` (mới, chưa có hành vi) + `PlayerSystem.ts` (`isFireHeld`) + `LevelUpSystem.ts` (callback đổi kỹ năng) + `GameScene.ts` nối, reset
- [ ] B. Đạn Năng Lượng (Lv1-9, 6 thuộc tính), bỏ đạn tạm, thêm `DEV_GRANT_SKILLS` (config.ts, mặc định rỗng, chủ dự án duyệt chung với kế hoạch; GĐ6 thay bằng Dev Mode)
- [ ] C. Đạn Bắn Tỉa · [ ] D. Sốc Điện · [ ] E. Bom Lửa · [ ] F. Trợ Thủ · [ ] G. Hạt Năng Lượng
- [ ] H. Dọn code tạm, cập nhật `README.md`, `AGENTS.md` mục 6, `SKILLS.md`; đổi sang `CHỜ TEST`
Rủi ro: A sửa `CollisionSystem` của GĐ4 chưa test; nhiều đạn/tia/hạt cùng lúc cần pool; thử thuộc tính Lv7/Lv9 bằng thẻ ngẫu nhiên rất lâu (Dev Mode thuộc GĐ6).
Xong khi: từng kỹ năng chạy từ Lv1 đến cấp thuộc tính, mỗi lựa chọn thuộc tính test được.

# STATE: trạng thái dự án

Luôn đọc sau `AGENTS.md`. **Sửa tại chỗ**: một việc chỉ có một mục, đổi trạng thái hoặc đánh dấu bước ngay trên dòng đó, không thêm dòng "đã đổi thành". Cập nhật lần cuối: 2026-12-03.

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
| GĐ5 Kỹ năng thật | XONG |
| Juice-2 Cảm giác đã tay đợt 2 | CHƯA LÀM |
| GĐ6 Power-up, menu tạm dừng, Dev Mode, màn kết thúc, thành tựu, tài liệu | CHƯA LÀM |
| Sau cùng (Endless, Overlevel, Chúc phúc, Di vật, tàu) | CHƯA LÀM |

## Việc đang mở

### Juice-2: Cảm giác đã tay đợt 2 (CHỜ DUYỆT)
Bước tiếp theo: Chủ dự án duyệt phạm vi/nguồn âm thanh (tổng hợp Web Audio hay file âm mới) và thứ tự làm (Juice-2 hay GĐ6 trước).
Phạm vi & file ảnh hưởng: `src/config.ts`, `src/audio/sound.ts`, `src/game/systems/DamageSystem.ts`, `src/game/systems/EffectsSystem.ts`, `src/game/GameScene.ts`.
Rủi ro: bloom tốn GPU trên máy yếu (đã có công tắc tắt); cần chốt nguồn âm thanh và có nên thêm quang sai màu khi rung mạnh không.
- [ ] J2a. Phân tầng âm thanh trúng/chết theo cỡ sát thương, âm riêng cho đòn chí mạng, biến thiên cao độ nhẹ (`SoundManager`, `DamageSystem`)
- [ ] J2b. Cân lại rung, hit-stop, bloom, cỡ số sát thương theo 6 kỹ năng thật (`config.ts`, `EffectsSystem`, `GameScene`)
- [ ] J2c. Tùy chọn quang sai màu nhẹ khi rung mạnh (`EffectsSystem` / camera filter, nếu chủ dự án duyệt)
Xong khi: bloom bật/tắt ổn định không tụt FPS đáng kể, âm theo cỡ sát thương và chí mạng hoạt động, chủ dự án xác nhận.

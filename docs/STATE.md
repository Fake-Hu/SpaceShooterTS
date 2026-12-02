# STATE: trạng thái dự án

Luôn đọc sau `AGENTS.md`. **Sửa tại chỗ**: một việc chỉ có một mục, đổi trạng thái hoặc đánh dấu bước ngay trên dòng đó, không thêm dòng "đã đổi thành". Cập nhật lần cuối: 2026-12-02 (Claude).

Trạng thái: `CHƯA LÀM` · `CHỜ DUYỆT` (kế hoạch chờ chủ dự án) · `ĐANG LÀM` · `CHỜ TEST` (code xong, chờ chủ dự án test) · `XONG` (chủ dự án đã test).
Bước: `[ ]` chưa làm · `[~]` đang sửa file của bước này · `[x]` xong. Mỗi bước là một file hoặc một thay đổi nhỏ.

| Giai đoạn | Trạng thái |
|---|---|
| GĐ0 Dọn lõi cũ | XONG |
| GĐ1 Chỉ số và công thức thuần | XONG |
| GĐ2 Quái mới, HP, hiển thị số | XONG |
| Juice-1 Cảm giác đã tay đợt 1 (gồm bloom neon, đồ họa Nova Drift) | XONG |
| GĐ3 Spawner 3 tầng và Boss Wave | XONG |
| GĐ4 EXP, cấp độ, màn chọn thẻ | CHỜ DUYỆT (phần còn lại, xem dưới) |
| GĐ5 Kỹ năng thật | CHƯA LÀM |
| Juice-2 Cảm giác đã tay đợt 2 | CHƯA LÀM |
| GĐ6 Power-up, menu tạm dừng, Dev Mode, màn kết thúc, thành tựu, tài liệu | CHƯA LÀM |
| Sau cùng (Endless, Overlevel, Chúc phúc, Di vật, tàu) | CHƯA LÀM |

Chờ chủ dự án test: không có.

## Việc đang mở

### GĐ4: EXP, cấp độ, màn chọn thẻ (CHỜ DUYỆT)
Cập nhật: 2026-12-02 (Claude)
Bước tiếp theo: chủ dự án duyệt kế hoạch phần còn lại bên dưới (do phiên trước hết quota nên chưa được duyệt), rồi làm từ bước 0.
Đã có trong repo (Claude đọc file ngày 2026-12-02): `data/skills.ts`; kiểu trong `types.ts`; trường EXP/cấp/`ownedSkills` trong `GameContext.ts`; `CardSystem.ts`; `GameUI.ts` (`showLevelUpCards`, `updateExpHUD`, `triggerLevelUpHotkey`); `index.html` (`levelUpScreen`, thanh EXP).
Chưa nối: `CardSystem` chưa được tạo trong `GameScene.ts`; chưa có `ExpOrbSystem.ts`; HUD chưa gọi `updateExpHUD`; chưa có chỗ nào mở màn thẻ.
Các bước dưới là đề xuất của Claude theo `DESIGN.md` §8, chưa duyệt:
- [ ] 0. Kiểm `audio/sound.ts`, `textures.ts`, `style.css`, `input/keyboard.ts` đã có phần GĐ4 chưa (hạt EXP, âm "tink", kiểu `.skill-card`, phím 1-3); ghi kết quả vào dòng này (ghi chú cũ nói đã xong, chưa kiểm)
- [ ] 1. `ExpOrbSystem.ts` (mới): pool tối đa 50 hạt, 3 loại 10/50/250 EXP, bay 2 nhịp, gộp khi vượt 50, `reset()`
- [ ] 2. `GameScene.ts`: tạo `ExpOrbSystem` + `CardSystem`; `startNewGame` reset EXP/cấp/kỹ năng; gọi update
- [ ] 3. Quái chết rơi hạt (chỗ xử lý quái chết trong `CollisionSystem.ts`/`EnemySystem.ts`); Boss rơi hạt lớn
- [ ] 4. `PlayerSystem.ts`: nhặt hạt, cộng EXP (nhân hiệu suất EXP), micro-pulse viền tàu
- [ ] 5. Lên cấp: dừng game, mở màn thẻ qua `GameUI.showLevelUpCards`, xử lý chọn thuộc tính / chọn 1 trong 2, tiếp tục; hàng đợi `levelUpQueue`; cap `LEVEL_CAP_TEMP`
- [ ] 6. `HudOverlay.syncDomHUD` gọi `updateExpHUD` (dirty-check)
- [ ] 7. Đạn tạm dùng `CardSystem.getTempEnergyMultiplier()`
- [ ] 8. Cập nhật `README.md` và `AGENTS.md` mục 6 (kiến trúc)
Xong khi: lên cấp dừng game đúng, chọn thẻ hoạt động, hạt không vượt 50.

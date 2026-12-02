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
| GĐ4 EXP, cấp độ, màn chọn thẻ | CHỜ TEST (xem dưới) |
| GĐ5 Kỹ năng thật | CHƯA LÀM |
| Juice-2 Cảm giác đã tay đợt 2 | CHƯA LÀM |
| GĐ6 Power-up, menu tạm dừng, Dev Mode, màn kết thúc, thành tựu, tài liệu | CHƯA LÀM |
| Sau cùng (Endless, Overlevel, Chúc phúc, Di vật, tàu) | CHƯA LÀM |

Chờ chủ dự án test: GĐ4.

## Việc đang mở

### GĐ4: EXP, cấp độ, màn chọn thẻ (CHỜ TEST)
Cập nhật: 2026-12-02 (Claude)
Bước tiếp theo: chủ dự án chạy lệnh và test tay (cuối mục), báo kết quả; đạt thì đổi GĐ4 thành `XONG` và xóa checklist này.
Chủ dự án giao "làm cho xong giai đoạn 4" (2026-12-02), coi như duyệt kế hoạch. Kiểm bước 0: `textures.ts` (3 texture hạt), `sound.ts` (`playExpPickup`), `style.css` (`.skill-card`, `.exp-*`), `index.html` (thanh EXP, `levelUpScreen`), `controls.ts` (phím 1-3) đã đủ, không cần sửa. Đã có từ trước: `data/skills.ts`, kiểu trong `types.ts`, trường EXP/cấp trong `GameContext.ts`, `CardSystem.ts`, `GameUI.showLevelUpCards`/`updateExpHUD`.
Quyết định kỹ thuật (Claude): hạt không có physics body, nhặt bằng khoảng cách (`PLAYER.EXP_PICKUP_RADIUS`) ngay trong `ExpOrbSystem`; `LevelUpSystem` (mới) giữ luồng lên cấp để `GameScene` không phình; chỉ quái bị đạn hạ mới rơi hạt (quái chết do va chạm tàu không rơi); Boss rơi 2 hạt lớn + 10 hạt nhỏ.
- [x] 0. Kiểm các file có sẵn (kết quả ở trên)
- [x] 1. `config.ts`: `EXP_ORBS.DROPS`, `TRAIL_COLORS`, `MAGNET_STEER_RATE`
- [x] 2. `formulas.ts` + `formulas.test.ts`: `applyExpGain` (cộng EXP, lên nhiều cấp một lần, chặn ở cap)
- [x] 3. `ExpOrbSystem.ts` (mới): pool 50 hạt, bay 2 nhịp, gộp khi vượt 50, nhặt, vệt đuôi, `reset()`
- [x] 4. `LevelUpSystem.ts` (mới): cộng EXP (nhân hiệu suất), hàng đợi `levelUpQueue`, mở/đóng màn thẻ, chọn thuộc tính / 1 trong 2, cap
- [x] 5. `PlayerSystem.ts`: `triggerPickupPulse` (micro-pulse khi nhặt hạt)
- [x] 6. `CollisionSystem.ts`: callback `onEnemyKilled`; đạn dùng `getBulletMultiplier` thay `TEMP_SKILL_MULTIPLIER`
- [x] 7. `HudOverlay.ts`: `syncDomHUD` gọi `updateExpHUD` (dirty-check)
- [x] 8. `EnemySystem.ts`, `BossSystem.ts`: HP quái theo cấp thật (`playerLevel`, thay giá trị tạm 1)
- [x] 9. `GameScene.ts`: tạo hệ thống, nối callback, dừng/tiếp tục khi lên cấp, reset ván
- [x] 10. `README.md`, `AGENTS.md` mục 6 (kiến trúc)
Chưa chạy kiểm tra. Lệnh: `npm run typecheck && npm run lint && npm run knip`, `npm run test` (có test `applyExpGain`), `npm run build`.
Test tay: (1) bắn quái → hạt xanh rơi, văng rồi bay cong vào tàu, tàu phình nhẹ, thanh EXP và `LV` tăng; (2) đủ EXP → game dừng, hiện 3 thẻ, bấm chuột hoặc phím 1-3 đều chọn được; thẻ mốc và Đạn Năng Lượng Lv6/Lv7 có màn nối tiếp; (3) đang chọn thẻ bấm Esc/P hoặc nút tạm dừng không làm game chạy tiếp; chọn xong thì chạy tiếp, phím di chuyển không bị kẹt; (4) hạ Boss rơi 2 hạt tím + nhiều hạt xanh, nhặt được nhiều cấp liền thì màn thẻ hiện lần lượt; (5) để hạt chất đống: không quá 50 hạt, hạt bị gộp thì phóng to; (6) chết / về menu / chơi lại → LV 1, EXP 0, không còn hạt; (7) cấp cao hơn thì HP quái mới sinh lớn hơn.
Xong khi: lên cấp dừng game đúng, chọn thẻ hoạt động, hạt không vượt 50.

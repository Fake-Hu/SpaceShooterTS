# decisions: các quyết định thiết kế đã bị thay

Chỉ ghi khi một **quyết định hoặc thiết kế đã bị thay** và còn giá trị tham khảo (xem `AGENTS.md` mục 3). Mỗi mục: ngày, cái cũ, cái mới, lý do. Mục mới thêm vào cuối. Nguồn các mục dưới: Handoff Log của `AGENTS.md` cũ (nay chỉ còn trong lịch sử git).

## 2026-12-01: Font chữ
- Cũ: Bebas Neue / ExcelsiorSans / Mikodacs.
- Mới: D-DIN chỉ cho số, Barlow cho mọi chữ còn lại (`docs/DESIGN.md` §2 mục 23, §11b).
- Lý do: chủ dự án muốn theo phong cách Honkai Star Rail; D-DIN không có dấu tiếng Việt nên cần Barlow.

## 2026-12-01: Hit-stop và rung màn hình (Juice-1)
- Cũ: hit-stop 40 ms khi quái chết, 100 ms khi hạ Boss; chí mạng có rung màn hình.
- Mới: chỉ hit-stop 100 ms khi hạ Boss (chỉ khựng hình ảnh, không dừng `simTime`); quái thường không hit-stop; chí mạng không hit-stop và không rung.
- Lý do: chủ dự án chỉnh sau khi test J1a.

## 2026-12-01: Né và hành vi quái (GĐ2)
- Cũ: né thành công tạo đệm 350 ms bỏ qua va chạm thân.
- Mới: né thành công cho bất tử nhấp nháy 600 ms (`PLAYER.DODGE_INVINCIBLE_MS`); quái va chạm khi người chơi đang bất tử hoặc vừa né thì không chết.
- Cũ: Tam giác và Vuông có telegraph; quái trật +50% (nhắm) / +25% (không nhắm), trần ×3,5; trần 14 quái cùng lúc.
- Mới: Tam giác và Vuông không telegraph, chỉ đi xuống; quái trật +10% / +5%, trần ×1,5 / ×1,25; sinh quái theo bậc số quái đang sống, tối đa 18.
- Lý do: chủ dự án chốt 6 điểm khi hoàn thiện GĐ2 (sau đó chỉnh thêm Máy bay giấy đứng yên 3,5s → 2s, Vuông zic-zac ngang 1,6 → 1,0).

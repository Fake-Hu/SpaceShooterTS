# HUONG_DAN: hướng dẫn cho chủ dự án

File này **chỉ để bạn đọc**, agent (Claude, Antigravity) không cần đọc.

## Tài liệu nằm ở đâu

| File | Dùng để |
|---|---|
| `AGENTS.md` | Quy tắc làm việc và kiến trúc code. Cả hai agent đọc đầu tiên. |
| `docs/STATE.md` | Trạng thái từng giai đoạn và các việc đang mở (kế hoạch chờ duyệt, việc dở). |
| `docs/DESIGN.md` | Thiết kế game: quyết định đã chốt, công thức, quái, spawner, EXP. |
| `docs/SKILLS.md` | Bảng kỹ năng (8 phép đang dùng; đọc khi sửa kỹ năng). |
| `docs/archive/decisions.md` | Quyết định thiết kế đã bị thay (bản cũ hơn xem lịch sử git). |

## Việc thường làm

- **Hết quota giữa chừng**: không cần làm gì. Agent ghi tiến độ vào `docs/STATE.md` (mục "Việc đang mở", bước `[~]` là bước đang sửa). Mở phiên mới và nói "làm tiếp việc dở"; agent mới đọc STATE.md, đối chiếu file thật rồi làm tiếp.
- **Duyệt kế hoạch**: kế hoạch chờ duyệt nằm trong STATE.md với trạng thái `CHỜ DUYỆT`. Bạn trả lời "duyệt" (hoặc nêu chỗ cần sửa) thì agent mới code.
- **Test xong một việc**: nói "XONG" cho agent, agent sẽ rút việc đó về một dòng trong bảng giai đoạn.
- **Việc lớn, nhiều file**: commit một mốc trước khi agent bắt đầu.

## Lệnh kiểm tra (bạn tự chạy)

- `npm run check`: typecheck + lint + knip + test.
- `npm run build`: kiểm tra kiểu và build bản production.
- Rồi chơi thử một ván: bắt đầu, tới Boss Wave, tạm dừng/tiếp tục, về menu, không có lỗi console mới.

## Project Claude (claude.ai)

File `claude-game-instructions.md` trong Project phải khớp với `AGENTS.md`. Nếu hai bên mâu thuẫn thì `AGENTS.md` thắng; hãy cập nhật file trong Project cho khớp.

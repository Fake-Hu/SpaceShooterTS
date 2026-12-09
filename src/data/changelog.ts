export interface ChangelogEntry {
  version: string;
  title?: string;
  isLatest?: boolean;
  content: string;
}

export const CURRENT_APP_VERSION = "v0.7.3";

/**
 * Lịch sử thay đổi (Change Log):
 * - Từ v0.1.0 -> v0.6.0 tương ứng với 6 giai đoạn trong file docs/STATE.md.
 * - Từ v0.7.0 trở đi được giữ nguyên văn theo nội dung chủ dự án cung cấp (không chỉnh sửa).
 */
export const CHANGELOG_ENTRIES: readonly ChangelogEntry[] = [
  {
    version: "v0.7.3",
    title: "Cân bằng Màn 2 & EXP, Quái Chữ Nhật, Pop up & Change log",
    isLatest: true,
    content: `Thêm mục Change log vào game cùng pop up cập nhật
Thêm số phiên bản vào game

EXP cần để lên cấp được tăng tổng thể, tăng mạnh ở các cấp độ đầu.
HP cơ bản hình chữ nhặt tăng từ 750 -> 900
Giảm mạnh tỉ lệ quái siêu cấp và tinh anh trong bộ quái của màn 2
Tăng HP quái theo thời gian giảm mức tăng ở đầu game, giảm mức tăng ở các độ khó thấp.
Tăng HP quái theo Lv giảm mức tăng ở các độ khó thấp.
Cứ mỗi 2 lv của người chơi sẽ khiến thời lượng tồn tại của các số hiển thị sát thương giảm 1% (max 30%)`
  },
  {
    version: "v0.7.2",
    title: "Công thức HP chính thức, VFX Ánh Chớp & Cân bằng kỹ năng",
    content: `Công thức HP đặt thành chính thức:
Hệ số Độ Khó Màn trong công thức HP được thay đổi như sau: (0,8+ (Độ khó màn/5))
Hệ số tăng HP theo thời gian: (1,2 + ĐộKhóMàn/25) ^ số phút đã chơi
Độ khó trong trận: 1 + 0,3 × số Boss đã qua × ĐộKhóMàn/2
Hệ số tăng HP theo lv: 1 + ( 0,035 + ĐộKhóMàn/200) × Lv

Hiệu ứng hình ảnh Ánh Chớp sửa: Sẽ là một tia sáng xoẹt qua trong 0,4s (Không đột ngột biến mất mà để lại những tàn nét đứt đoạn ở đuôi vệt sáng) , áp dụng cho tất cả thuộc tính của nó

Cân bằng:
Độ dài của thuộc tính Đoạ thiên tăng lên 620px. Chiều rộng gốc của Ánh chớp thành 310px, Sát thương gốc Ánh chớp tăng 550 -> 580%
Thuộc tính Bom Nalpal tăng Kích cỡ +50% -> +60%
Thuộc tính Xoá Sổ: Hồi chiêu +85% -> +100%; Kích cỡ -15% -> +10%
Thuộc tính Rải Bom: Phạm vi nổ x1 -> x1,25
Thuộc tính Công suất lớn: Hồi chiêu -15% -> -25%
Thuộc tính Hạt tích điện: Gây sát thương mỗi 0,5 -> 0,4s; Thời lượng +2,5 -> +2s; Tốc độ bay -50% -> -40%
Thuộc tính Hợp thể loại bỏ dòng chuỗi 0,05s (Sử dụng chuỗi gốc là 0,1s). Số lượng +7 mỗi trợ thủ -> +8 mỗi trợ thủ
Thuộc tính Khí ăn mòn: gây 100% -> 90% sát thương bom lửa mỗi giây

Sửa lại thông tinh ghi trên nâng cấp/skill Ánh Chớp và Pháo yểm trợ cho đồng nhất với các skill còn lại
Sửa lại thông tin ghi trên thẻ các kĩ năng bị động cho hợp lí và không bị lặp ý
Thêm 3 bài nhạc menu mới`
  },
  {
    version: "v0.7.1",
    title: "Kỹ năng mới, Chiến cơ mới & Màn mới (beta)",
    content: `Thêm 2 kĩ năng mới: Ánh Chớp, Pháo Yểm Trợ
Thêm 2 tàu mới
Thêm màn mới (beta)`
  },
  {
    version: "v0.7.0",
    title: "Hoàn thiện cơ bản",
    content: `Hoàn thiện cơ bản`
  },
  {
    version: "v0.6.0",
    title: "GĐ6: Power-up, Menu tạm dừng, Dev Mode, Thành tựu & Chọn màn",
    content: `Vật phẩm rơi Power-up trong trận: Hồi máu +30 HP, Tăng công 10s và Hào quang bất tử 10s.
Menu tạm dừng hoàn chỉnh 2 tab: Chỉ số chi tiết (bấm Atk xem chỉ số cộng thêm) và Danh sách kỹ năng/thuộc tính đã sở hữu.
Bộ công cụ Dev Mode hỗ trợ can thiệp chỉ số, cấp độ, bất tử và triệu hồi Boss thử nghiệm.
Màn hình kết thúc trận đấu Thắng / Thua kèm tóm tắt chỉ số chi tiết và nút chơi Chế độ Vô tận.
Hệ thống 12 thành tựu roguelite gắn liền tiến trình người chơi.
Giao diện Chọn Màn chơi (Màn 1: Biển Ngân Hà) kèm lưu kỷ lục cao nhất từng màn.`
  },
  {
    version: "v0.5.0",
    title: "GĐ5: Hệ thống kỹ năng hoàn chỉnh & Cảm giác chiến đấu",
    content: `Triển khai đầy đủ hệ thống 8 kỹ năng chiến đấu: Đạn Năng Lượng, Tia Laze, Sốc Điện, Đạn Bắn Tỉa, Hạt Năng Lượng, Bom Lửa, Vệ Tinh Trợ Thủ.
Mỗi kỹ năng sở hữu nhánh tiến hóa và thuộc tính đặc trưng (sát thương, kích cỡ, phạm vi, hồi chiêu).
Hiệu ứng âm thanh SFX chiến đấu, nổ hạt năng lượng và va chạm sống động.`
  },
  {
    version: "v0.4.0",
    title: "GĐ4: Hệ thống EXP, Cấp độ & Chọn thẻ nâng cấp",
    content: `Hệ thống hạt EXP 3 kích cỡ (nhỏ, vừa, lớn) với cơ chế văng giảm tốc và hút cong linh hoạt về phía phi thuyền.
Cơ chế thăng cấp phi thuyền và thanh EXP mượt mà trên HUD.
Giao diện chọn 3 thẻ nâng cấp ngẫu nhiên khi lên cấp: bao gồm nâng cấp kỹ năng và thẻ bị động.`
  },
  {
    version: "v0.3.0",
    title: "GĐ3: Spawner 3 tầng & Boss Wave định kỳ",
    content: `Cơ chế Spawner 3 tầng: Túi quái ngẫu nhiên theo phút, Đợt định dạng cố định và Đợt Boss định kỳ.
Vệt cảnh báo nguy hiểm (telegraph) cho các đợt quái nhắm lao nhanh.
Đợt xuất hiện Boss định kỳ kèm tùy biến âm nhạc chiến đấu gay cấn.`
  },
  {
    version: "v0.2.0",
    title: "GĐ2: Quái mới, HP, Số nhảy nổi & Đồ họa Neon",
    content: `Bổ sung 4 hình dạng quái đặc trưng: Tròn, Tam giác, Vuông, Máy bay giấy với quy luật di chuyển riêng biệt.
Công thức tính HP quái tăng theo thời gian sinh tồn và cấp độ phi thuyền.
Hiển thị số sát thương nhảy nổi trên mục tiêu trúng đòn (phân biệt sát thương thường và chí mạng).
Hiệu ứng đồ họa neon phát sáng phong cách Nova Drift cùng bộ lọc Bloom rực rỡ.`
  },
  {
    version: "v0.1.0",
    title: "GĐ1: Chỉ số và công thức thuần",
    content: `Tái cấu trúc mã nguồn dự án thành kiến trúc module hóa sạch sẽ.
Thiết lập hệ thống chỉ số phi thuyền hoàn chỉnh (Atk, HP, % tăng sát thương, % chí mạng, giảm hồi chiêu).
Công thức toán học thuần túy: sát thương, giảm hồi chiêu nhiều bậc (CDR) và tỷ lệ né tránh kèm bộ kiểm thử tự động.`
  }
];

export function getLatestChangelog(): ChangelogEntry {
  return CHANGELOG_ENTRIES[0];
}

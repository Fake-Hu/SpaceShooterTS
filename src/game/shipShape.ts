import { DEFAULT_SHIP_ID, SHIPS } from "../data/ships";
import type { ShipId } from "../types";

// Vẽ 8 mẫu phi thuyền phong cách Nova Drift: giáp phân mảng tối, viền neon sắc nét và lõi trắng rực.
// Dùng chung cho Phaser texture (textures.ts) và Hangar preview trên menu chính.
export function drawShipShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  shipId: ShipId = DEFAULT_SHIP_ID
): void {
  const spec = SHIPS[shipId];
  const cx = x + w / 2;
  const top = y;
  const bottom = y + h;

  ctx.save();
  ctx.lineJoin = "round";

  const strokeNeon = (color: string, width: number, blur = 7): void => {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.stroke();
  };

  if (shipId === "vanguard") {
    // Tiêm kích cánh xuôi cân đối
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 12, top + 20);
      ctx.lineTo(cx + side * (w * 0.5), bottom - 7);
      ctx.lineTo(cx + side * (w * 0.42), bottom - 1);
      ctx.lineTo(cx + side * 14, bottom - 13);
      ctx.closePath();
      ctx.fillStyle = spec.hullDark;
      ctx.fill();
      strokeNeon(spec.accentColor, 2.2, 7);

      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(cx + side * 15, top + 30);
      ctx.lineTo(cx + side * (w * 0.41), bottom - 7);
      ctx.strokeStyle = spec.glowColor;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  } else if (shipId === "carrier") {
    // Mẫu hạm khoang UAV hai cánh vuông góc vững chãi
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 11, top + 16);
      ctx.lineTo(cx + side * (w * 0.46), top + 28);
      ctx.lineTo(cx + side * (w * 0.5), bottom - 8);
      ctx.lineTo(cx + side * (w * 0.34), bottom - 3);
      ctx.lineTo(cx + side * 14, bottom - 14);
      ctx.closePath();
      ctx.fillStyle = spec.hullDark;
      ctx.fill();
      strokeNeon(spec.accentColor, 2.2, 7);

      // Khoang drone sáng trên mỗi cánh
      ctx.shadowBlur = 0;
      ctx.fillStyle = spec.glowColor;
      ctx.beginPath();
      ctx.arc(cx + side * (w * 0.31), top + 40, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (shipId === "inferno") {
    // Pháo hạm giáp nặng cánh ngược hầm hố
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 14, top + 10);
      ctx.lineTo(cx + side * (w * 0.48), top + 24);
      ctx.lineTo(cx + side * (w * 0.45), bottom - 4);
      ctx.lineTo(cx + side * 16, bottom - 16);
      ctx.closePath();
      ctx.fillStyle = spec.hullDark;
      ctx.fill();
      strokeNeon(spec.accentColor, 2.4, 8);

      // Ống phóng plasma trên cánh
      ctx.shadowBlur = 0;
      ctx.strokeStyle = spec.glowColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + side * 21, top + 18);
      ctx.lineTo(cx + side * 21, bottom - 15);
      ctx.stroke();
    }
  } else if (shipId === "prism") {
    // Lăng kính 4 cánh tinh thể đối xứng góc nhọn
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 10, top + 22);
      ctx.lineTo(cx + side * (w * 0.5), top + 34);
      ctx.lineTo(cx + side * (w * 0.34), bottom - 3);
      ctx.lineTo(cx + side * 12, bottom - 15);
      ctx.closePath();
      ctx.fillStyle = spec.hullDark;
      ctx.fill();
      strokeNeon(spec.accentColor, 2.2, 8);

      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(cx + side * 14, top + 28);
      ctx.lineTo(cx + side * (w * 0.41), top + 36);
      ctx.lineTo(cx + side * (w * 0.28), bottom - 11);
      ctx.strokeStyle = spec.glowColor;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  } else if (shipId === "volt") {
    // Lôi điện hai càng phóng điện vươn về phía trước
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 18, top + 6);
      ctx.lineTo(cx + side * (w * 0.46), top + 34);
      ctx.lineTo(cx + side * (w * 0.4), bottom - 4);
      ctx.lineTo(cx + side * 13, bottom - 14);
      ctx.lineTo(cx + side * 12, top + 24);
      ctx.closePath();
      ctx.fillStyle = spec.hullDark;
      ctx.fill();
      strokeNeon(spec.accentColor, 2.2, 8);

      ctx.shadowBlur = 4;
      ctx.shadowColor = spec.glowColor;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx + side * 18, top + 7, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (shipId === "bomber") {
    // Oanh Tạc: cánh kép rộng hầm hố mang khoang tên lửa quỹ đạo
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 12, top + 14);
      ctx.lineTo(cx + side * (w * 0.49), top + 28);
      ctx.lineTo(cx + side * (w * 0.49), bottom - 10);
      ctx.lineTo(cx + side * (w * 0.34), bottom - 4);
      ctx.lineTo(cx + side * 14, bottom - 13);
      ctx.closePath();
      ctx.fillStyle = spec.hullDark;
      ctx.fill();
      strokeNeon(spec.accentColor, 2.4, 8);

      // Khoang tên lửa rực sáng trên mỗi cánh
      ctx.shadowBlur = 4;
      ctx.shadowColor = spec.glowColor;
      ctx.fillStyle = spec.glowColor;
      ctx.fillRect(cx + side * 21 - (side > 0 ? 3 : 0), top + 25, 3, 19);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx + side * 21 - (side > 0 ? 2.2 : -0.8), top + 22, 1.5, 4);
    }
  } else if (shipId === "lumina") {
    // Bạch Quang: cánh kiếm quang mảnh vút trắng bạc - lam băng
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 9, top + 15);
      ctx.lineTo(cx + side * (w * 0.5), top + 22);
      ctx.lineTo(cx + side * (w * 0.36), bottom - 3);
      ctx.lineTo(cx + side * 11, bottom - 16);
      ctx.closePath();
      ctx.fillStyle = spec.hullDark;
      ctx.fill();
      strokeNeon(spec.accentColor, 2.1, 8);

      ctx.shadowBlur = 5;
      ctx.shadowColor = spec.glowColor;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + side * 14, top + 20);
      ctx.lineTo(cx + side * (w * 0.42), top + 25);
      ctx.stroke();
    }
  } else {
    // Xạ thủ (railgun): cánh hẹp tốc độ cao + mũi nòng dài
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 9, top + 26);
      ctx.lineTo(cx + side * (w * 0.44), bottom - 9);
      ctx.lineTo(cx + side * (w * 0.36), bottom - 2);
      ctx.lineTo(cx + side * 11, bottom - 13);
      ctx.closePath();
      ctx.fillStyle = spec.hullDark;
      ctx.fill();
      strokeNeon(spec.accentColor, 2.1, 7);

      // Thanh ngắm phụ hai bên
      ctx.shadowBlur = 0;
      ctx.strokeStyle = spec.glowColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + side * 10, top + 12);
      ctx.lineTo(cx + side * 10, top + 34);
      ctx.stroke();
    }
  }

  // Thân chính mũi nhọn (biến tấu nhẹ cho mẫu Hạm / Xạ Thủ / Oanh Tạc / Bạch Quang)
  const noseHalf =
    shipId === "railgun" || shipId === "lumina"
      ? 9
      : shipId === "inferno" || shipId === "bomber"
        ? 14
        : 12;
  const tailHalf = shipId === "carrier" || shipId === "bomber" ? 13 : 10;
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx + noseHalf, top + 28);
  ctx.lineTo(cx + tailHalf, bottom - 7);
  ctx.lineTo(cx + 4, bottom - 11);
  ctx.lineTo(cx - 4, bottom - 11);
  ctx.lineTo(cx - tailHalf, bottom - 7);
  ctx.lineTo(cx - noseHalf, top + 28);
  ctx.closePath();

  const hullGrad = ctx.createLinearGradient(0, top, 0, bottom);
  hullGrad.addColorStop(0, spec.hullLight);
  hullGrad.addColorStop(0.55, spec.hullDark);
  hullGrad.addColorStop(1, "#020617");
  ctx.fillStyle = hullGrad;
  ctx.fill();
  strokeNeon(spec.glowColor, 2.4, 8);

  // Khe năng lượng mũi + lõi lò phản ứng trắng rực
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
  ctx.beginPath();
  ctx.moveTo(cx, top + 4);
  ctx.lineTo(cx + 3.4, top + 16);
  ctx.lineTo(cx, top + 22);
  ctx.lineTo(cx - 3.4, top + 16);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = "#ffffff";
  ctx.shadowBlur = 8;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(cx, top + 33, 4.2, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = spec.accentColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

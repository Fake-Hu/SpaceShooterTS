import type { EnemyShape } from "../types";

function hexToRgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

// Pha màu hex với trắng (k = 0 giữ nguyên, k = 1 trắng hoàn toàn).
function lighten(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * k);
  return `rgb(${mix((n >> 16) & 255)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

// Dựng đường viền của một hình trong khung [left, left + width] x [top, top + height] (chưa fill/stroke).
// Tam giác và Máy bay giấy hướng mũi xuống.
function tracePath(
  ctx: CanvasRenderingContext2D,
  shape: EnemyShape,
  left: number,
  top: number,
  width: number,
  height: number
): void {
  const right = left + width;
  const bottom = top + height;
  const cx = left + width / 2;
  const cy = top + height / 2;

  ctx.beginPath();
  switch (shape) {
    case "triangle":
      ctx.moveTo(left, top);
      ctx.lineTo(right, top);
      ctx.lineTo(cx, bottom);
      break;
    case "square":
      ctx.rect(left, top, width, height);
      break;
    case "circle":
      ctx.arc(cx, cy, Math.min(width, height) / 2, 0, Math.PI * 2);
      break;
    case "paperPlane":
      ctx.moveTo(cx, bottom);
      ctx.lineTo(left, top);
      ctx.lineTo(cx, top + height * 0.32);
      ctx.lineTo(right, top);
      break;
    case "rectangle":
      ctx.rect(left, top, width, height);
      break;
  }
  ctx.closePath();
}

// Chi tiết giáp vector phong cách Nova Drift (vẽ trong vùng đã clip theo hình):
// cắt mảng giáp tối, khe sáng neon, đinh/mũi trắng bắt Bloom, chừa vùng giữa cho nhãn HP.
function drawDetails(
  ctx: CanvasRenderingContext2D,
  shape: EnemyShape,
  left: number,
  top: number,
  width: number,
  height: number,
  color: string
): void {
  const right = left + width;
  const bottom = top + height;
  const cx = left + width / 2;
  const cy = top + height / 2;
  const seamDark = "rgba(2, 1, 10, 0.9)";
  const whiteCore = "rgba(255, 255, 255, 0.9)";

  // Khung giáp trong thu nhỏ + đường cắt tách mảng
  if (shape !== "circle") {
    const k = 0.72;
    const px = cx;
    const py = shape === "triangle" ? top + height / 3 : shape === "paperPlane" ? top + height * 0.45 : cy;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(k, k);
    ctx.translate(-px, -py);
    tracePath(ctx, shape, left, top, width, height);
    ctx.lineWidth = 3.2 / k;
    ctx.strokeStyle = seamDark;
    ctx.stroke();
    ctx.lineWidth = 1.4 / k;
    ctx.strokeStyle = hexToRgba(color, 0.78);
    ctx.stroke();
    ctx.restore();
  }

  switch (shape) {
    case "triangle": {
      // Hai khe cắt cánh trên + mũi nhọn phát sáng trắng ở đỉnh dưới
      ctx.strokeStyle = seamDark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(left + width * 0.28, top);
      ctx.lineTo(cx - width * 0.14, top + height * 0.34);
      ctx.moveTo(right - width * 0.28, top);
      ctx.lineTo(cx + width * 0.14, top + height * 0.34);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx - width * 0.14, bottom - height * 0.32);
      ctx.lineTo(cx + width * 0.14, bottom - height * 0.32);
      ctx.lineTo(cx, bottom - height * 0.04);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = whiteCore;
      ctx.beginPath();
      ctx.moveTo(cx - width * 0.06, bottom - height * 0.26);
      ctx.lineTo(cx + width * 0.06, bottom - height * 0.26);
      ctx.lineTo(cx, bottom - height * 0.08);
      ctx.closePath();
      ctx.fill();

      for (const sx of [left + width * 0.14, right - width * 0.14]) {
        ctx.beginPath();
        ctx.arc(sx, top + height * 0.11, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "square": {
      // Cắt chéo 4 mảng giáp góc + khe năng lượng sáng ở bốn cạnh
      ctx.strokeStyle = seamDark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(left, top + height * 0.25);
      ctx.lineTo(left + width * 0.25, top);
      ctx.moveTo(right - width * 0.25, top);
      ctx.lineTo(right, top + height * 0.25);
      ctx.moveTo(left, bottom - height * 0.25);
      ctx.lineTo(left + width * 0.25, bottom);
      ctx.moveTo(right - width * 0.25, bottom);
      ctx.lineTo(right, bottom - height * 0.25);
      ctx.stroke();

      ctx.fillStyle = whiteCore;
      for (const sx of [left + 10, right - 10]) {
        for (const sy of [top + 10, bottom - 10]) {
          ctx.beginPath();
          ctx.arc(sx, sy, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = color;
      ctx.fillRect(cx - 11, top + 5, 22, 3.5);
      ctx.fillRect(cx - 11, bottom - 8.5, 22, 3.5);
      ctx.fillStyle = whiteCore;
      ctx.fillRect(cx - 6, top + 6, 12, 1.5);
      ctx.fillRect(cx - 6, bottom - 7.5, 12, 1.5);
      break;
    }
    case "circle": {
      // Vòng giáp phân đoạn đứt nét + khe năng lượng trắng ở 4 cực rìa
      const r = Math.min(width, height) / 2;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = seamDark;
      ctx.setLineDash([14, 8]);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 2;
      ctx.strokeStyle = hexToRgba(color, 0.95);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.lineWidth = 2.6;
      ctx.strokeStyle = whiteCore;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.89, Math.PI * 1.12, Math.PI * 1.44);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.89, Math.PI * 0.12, Math.PI * 0.44);
      ctx.stroke();
      break;
    }
    case "paperPlane": {
      // Sống lưng sáng trắng + hai múi cánh tách khe
      ctx.strokeStyle = seamDark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(left + width * 0.25, top + height * 0.08);
      ctx.lineTo(cx - width * 0.12, bottom - height * 0.35);
      ctx.moveTo(right - width * 0.25, top + height * 0.08);
      ctx.lineTo(cx + width * 0.12, bottom - height * 0.35);
      ctx.stroke();

      ctx.lineWidth = 2.2;
      ctx.strokeStyle = whiteCore;
      ctx.beginPath();
      ctx.moveTo(cx, top + height * 0.62);
      ctx.lineTo(cx, bottom - 5);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(left, top);
      ctx.lineTo(left + width * 0.3, top);
      ctx.lineTo(left + width * 0.14, top + height * 0.26);
      ctx.closePath();
      ctx.moveTo(right, top);
      ctx.lineTo(right - width * 0.3, top);
      ctx.lineTo(right - width * 0.14, top + height * 0.26);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "rectangle": {
      // Hai vách chắn kiên cố hai bên + thanh năng lượng chắn ngang trên dưới
      ctx.strokeStyle = seamDark;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(left + width * 0.16, top);
      ctx.lineTo(left + width * 0.24, bottom);
      ctx.moveTo(right - width * 0.16, top);
      ctx.lineTo(right - width * 0.24, bottom);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.fillRect(left + width * 0.28, top + 4, width * 0.44, 3.2);
      ctx.fillRect(left + width * 0.28, bottom - 7.2, width * 0.44, 3.2);

      ctx.fillStyle = whiteCore;
      ctx.fillRect(cx - width * 0.12, top + 4.8, width * 0.24, 1.6);
      ctx.fillRect(cx - width * 0.12, bottom - 6.4, width * 0.24, 1.6);

      for (const sx of [left + 10, right - 10]) {
        for (const sy of [top + 10, bottom - 10]) {
          ctx.beginPath();
          ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
  }
}

// Vẽ một hình quái kiểu neon (viền sáng + glow) vào canvas. `pad` là lề chừa cho glow:
// hình chiếm vùng [pad, pad + width] x [pad, pad + height].
// Bản thường: nền tối + lớp màu chuyển sắc + chi tiết + tấm nền tối ở nơi nhãn HP (`labelOffsetY` lệch so với tâm)
// để số luôn đọc được. Bản nháy khi trúng đạn (`flashStrength` > 0, thường 0,3-0,5): vẽ y như bản thường nhưng
// phủ thêm lớp trắng mờ và viền sáng hơn, nên vẫn thấy màu và chi tiết (không trắng xóa); tấm nền tối vẽ sau lớp
// trắng nên số vẫn đọc được.
export function drawEnemyShape(
  ctx: CanvasRenderingContext2D,
  shape: EnemyShape,
  width: number,
  height: number,
  pad: number,
  strokeColor: string,
  fillColor: string,
  labelOffsetY: number,
  flashStrength = 0,
  glowBlur?: number,
  strokeBonus = 0,
  outlineColor?: string
): void {
  const left = pad;
  const top = pad;
  const bottom = pad + height;
  const cx = pad + width / 2;
  const cy = pad + height / 2;

  ctx.save();
  tracePath(ctx, shape, left, top, width, height);
  ctx.fillStyle = fillColor;
  ctx.fill();

  ctx.clip();

  const tint = ctx.createLinearGradient(0, top, 0, bottom);
  tint.addColorStop(0, hexToRgba(strokeColor, 0.7));
  tint.addColorStop(1, hexToRgba(strokeColor, 0.22));
  ctx.fillStyle = tint;
  ctx.fillRect(left, top, width, height);

  drawDetails(ctx, shape, left, top, width, height, strokeColor);

  const flashing = flashStrength > 0;
  if (flashing) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flashStrength})`;
    ctx.fillRect(left, top, width, height);
  }

  const plateY = cy + labelOffsetY;
  const plateR = shape === "rectangle" ? height * 0.56 : Math.min(width, height) * 0.42;
  const plate = ctx.createRadialGradient(cx, plateY, 0, cx, plateY, plateR);
  plate.addColorStop(0, "rgba(2, 6, 23, 0.8)");
  plate.addColorStop(0.65, "rgba(2, 6, 23, 0.55)");
  plate.addColorStop(1, "rgba(2, 6, 23, 0)");
  ctx.fillStyle = plate;
  ctx.fillRect(left, top, width, height);
  ctx.restore();

  // Viền neon vẽ sau cùng + viền trắng mảnh bên trong; nếu có outlineColor (Tinh Anh/Siêu Cấp) thì vẽ viền ngoài nổi bật.
  const edge = flashing ? lighten(strokeColor, 0.72) : strokeColor;
  ctx.save();
  tracePath(ctx, shape, left, top, width, height);
  ctx.lineJoin = "round";

  if (outlineColor) {
    ctx.lineWidth = 6 + strokeBonus;
    ctx.strokeStyle = outlineColor;
    ctx.shadowColor = outlineColor;
    ctx.shadowBlur = glowBlur ?? 8;
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = edge;
    ctx.stroke();
  } else {
    ctx.lineWidth = 3.2 + strokeBonus;
    ctx.strokeStyle = edge;
    ctx.shadowColor = edge;
    ctx.shadowBlur = glowBlur ?? (flashing ? 10 : 8);
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = flashing ? "#ffffff" : "rgba(255, 255, 255, 0.55)";
  ctx.stroke();
  ctx.restore();
}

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
  }
  ctx.closePath();
}

// Chi tiết bên trong từng hình (vẽ trong vùng đã clip theo hình). Chỉ đặt ở rìa, tránh vùng giữa nơi có nhãn HP.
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
  const bright = "rgba(255, 255, 255, 0.85)";

  // Viền trong mảnh: thu nhỏ hình quanh tâm rồi vẽ lại (circle dùng vòng đứt nét riêng bên dưới).
  if (shape !== "circle") {
    const k = 0.72;
    const px = cx;
    const py = shape === "triangle" ? top + height / 3 : shape === "paperPlane" ? top + height * 0.45 : cy;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(k, k);
    ctx.translate(-px, -py);
    tracePath(ctx, shape, left, top, width, height);
    ctx.lineWidth = 1.5 / k;
    ctx.strokeStyle = hexToRgba(color, 0.6);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = bright;
  ctx.strokeStyle = bright;

  switch (shape) {
    case "triangle": {
      // Đinh nhọn ở mũi (phía dưới nhãn) và hai đinh tán ở góc trên.
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx - width * 0.12, bottom - height * 0.3);
      ctx.lineTo(cx + width * 0.12, bottom - height * 0.3);
      ctx.lineTo(cx, bottom - height * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = bright;
      for (const sx of [left + width * 0.14, right - width * 0.14]) {
        ctx.beginPath();
        ctx.arc(sx, top + height * 0.12, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "square": {
      // Đinh tán ở bốn góc và hai khe ở giữa cạnh trên/dưới.
      for (const sx of [left + 9, right - 9]) {
        for (const sy of [top + 9, bottom - 9]) {
          ctx.beginPath();
          ctx.arc(sx, sy, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = color;
      ctx.fillRect(cx - 9, top + 6, 18, 3);
      ctx.fillRect(cx - 9, bottom - 9, 18, 3);
      break;
    }
    case "circle": {
      // Vòng đứt nét quanh rìa và vệt sáng phản chiếu ở góc trên trái.
      const r = Math.min(width, height) / 2;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = hexToRgba(color, 0.9);
      ctx.setLineDash([12, 7]);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 3;
      ctx.strokeStyle = bright;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.88, Math.PI * 1.1, Math.PI * 1.45);
      ctx.stroke();
      break;
    }
    case "paperPlane": {
      // Nếp gấp giữa thân (phía dưới nhãn) và hai múi cánh tô đậm.
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, top + height * 0.64);
      ctx.lineTo(cx, bottom - 4);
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
  }
}

// Mảnh vỡ khi quái chết (Juice-1): hình quái thu nhỏ, tô trắng (màu thật do tint của particle), glow nhẹ.
// Hình chiếm khung shapePx x shapePx ở giữa canvas texturePx x texturePx.
export function drawDebrisShape(
  ctx: CanvasRenderingContext2D,
  shape: EnemyShape,
  texturePx: number,
  shapePx: number
): void {
  const pad = (texturePx - shapePx) / 2;
  ctx.save();
  tracePath(ctx, shape, pad, pad, shapePx, shapePx);
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "#ffffff";
  ctx.shadowBlur = Math.max(0, pad - 1);
  ctx.fill();
  ctx.restore();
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
  glowBlur?: number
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
  const plateR = Math.min(width, height) * 0.42;
  const plate = ctx.createRadialGradient(cx, plateY, 0, cx, plateY, plateR);
  plate.addColorStop(0, "rgba(2, 6, 23, 0.8)");
  plate.addColorStop(0.65, "rgba(2, 6, 23, 0.55)");
  plate.addColorStop(1, "rgba(2, 6, 23, 0)");
  ctx.fillStyle = plate;
  ctx.fillRect(left, top, width, height);
  ctx.restore();

  // Viền neon vẽ sau cùng, không clip để glow tràn ra ngoài. Bản nháy: viền sáng hơn và glow rộng hơn (tối đa bằng lề texture).
  const edge = flashing ? lighten(strokeColor, 0.6) : strokeColor;
  ctx.save();
  tracePath(ctx, shape, left, top, width, height);
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.strokeStyle = edge;
  ctx.shadowColor = edge;
  ctx.shadowBlur = glowBlur ?? (flashing ? 10 : 8);
  ctx.stroke();
  ctx.restore();
}

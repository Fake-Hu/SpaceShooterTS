import type { EnemyShape } from "../types";

// Vẽ một hình quái kiểu neon (viền sáng + glow) vào canvas. `pad` là lề chừa cho glow:
// hình chiếm vùng [pad, pad + width] x [pad, pad + height]. Tam giác và Máy bay giấy hướng mũi xuống.
export function drawEnemyShape(
  ctx: CanvasRenderingContext2D,
  shape: EnemyShape,
  width: number,
  height: number,
  pad: number,
  strokeColor: string,
  fillColor: string
): void {
  const left = pad;
  const top = pad;
  const right = pad + width;
  const bottom = pad + height;
  const cx = pad + width / 2;
  const cy = pad + height / 2;

  ctx.save();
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

  ctx.fillStyle = fillColor;
  ctx.fill();

  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.strokeStyle = strokeColor;
  ctx.shadowColor = strokeColor;
  ctx.shadowBlur = 8;
  ctx.stroke();
  ctx.restore();
}

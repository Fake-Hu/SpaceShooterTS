const WING_COLOR = "#0284c7";
const BODY_COLOR = "#38bdf8";

export function drawShipShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  flameLen: number
): void {
  const cx = x + w / 2;
  const top = y;
  const bottom = y + h;

  // Ngọn lửa động cơ
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.moveTo(cx - 7, bottom - 4);
  ctx.lineTo(cx + 7, bottom - 4);
  ctx.lineTo(cx, bottom + flameLen);
  ctx.closePath();
  ctx.fill();

  // Cánh
  ctx.fillStyle = WING_COLOR;
  ctx.beginPath();
  ctx.moveTo(cx, top + 10);
  ctx.lineTo(x + w, bottom - 4);
  ctx.lineTo(cx + 8, bottom - 10);
  ctx.lineTo(cx - 8, bottom - 10);
  ctx.lineTo(x, bottom - 4);
  ctx.closePath();
  ctx.fill();

  // Thân
  ctx.fillStyle = BODY_COLOR;
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx + 10, bottom - 6);
  ctx.lineTo(cx - 10, bottom - 6);
  ctx.closePath();
  ctx.fill();

  // Buồng lái
  ctx.fillStyle = "#e0f2fe";
  ctx.beginPath();
  ctx.ellipse(cx, top + 20, 4, 8, 0, 0, Math.PI * 2);
  ctx.fill();
}

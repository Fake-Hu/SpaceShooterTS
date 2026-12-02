// Vẽ phi thuyền phong cách Nova Drift: giáp phân mảng tối, viền neon cyan sắc nét và lõi năng lượng trắng.
// Lửa đẩy được vẽ tách riêng bằng sprite động trong PlayerSystem (J1c).
export function drawShipShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w / 2;
  const top = y;
  const bottom = y + h;

  ctx.save();

  // 1. Hai cánh ngoài tách khe khỏi thân chính (giáp tối + viền neon)
  const drawWing = (side: -1 | 1) => {
    ctx.beginPath();
    ctx.moveTo(cx + side * 12, top + 20);
    ctx.lineTo(cx + side * (w * 0.5), bottom - 7);
    ctx.lineTo(cx + side * (w * 0.42), bottom - 1);
    ctx.lineTo(cx + side * 14, bottom - 13);
    ctx.closePath();
    ctx.fillStyle = "#08142b";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#22d3ee";
    ctx.shadowColor = "#22d3ee";
    ctx.shadowBlur = 7;
    ctx.stroke();

    // Đường năng lượng bên trong cánh
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(cx + side * 15, top + 30);
    ctx.lineTo(cx + side * (w * 0.41), bottom - 7);
    ctx.strokeStyle = "rgba(165, 243, 252, 0.75)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
  };
  drawWing(-1);
  drawWing(1);

  // 2. Thân chính mũi nhọn
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx + 12, top + 28);
  ctx.lineTo(cx + 10, bottom - 7);
  ctx.lineTo(cx + 4, bottom - 11);
  ctx.lineTo(cx - 4, bottom - 11);
  ctx.lineTo(cx - 10, bottom - 7);
  ctx.lineTo(cx - 12, top + 28);
  ctx.closePath();

  const hullGrad = ctx.createLinearGradient(0, top, 0, bottom);
  hullGrad.addColorStop(0, "#164e63");
  hullGrad.addColorStop(0.5, "#0b2240");
  hullGrad.addColorStop(1, "#050b18");
  ctx.fillStyle = hullGrad;
  ctx.fill();

  ctx.lineWidth = 2.4;
  ctx.strokeStyle = "#67e8f9";
  ctx.shadowColor = "#22d3ee";
  ctx.shadowBlur = 8;
  ctx.stroke();

  // 3. Khe hở giáp trước mũi và lõi lò phản ứng trắng rực (bắt Bloom tốt)
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
  ctx.beginPath();
  ctx.moveTo(cx, top + 4);
  ctx.lineTo(cx + 3.5, top + 16);
  ctx.lineTo(cx, top + 22);
  ctx.lineTo(cx - 3.5, top + 16);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = "#ffffff";
  ctx.shadowBlur = 8;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(cx, top + 33, 4.2, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Viền xanh bao quanh buồng lái trắng
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#22d3ee";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

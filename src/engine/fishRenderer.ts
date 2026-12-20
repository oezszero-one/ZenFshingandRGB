import type { FishBodyType } from '../types/game';

export function drawProceduralFish(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  size: number,
  colors: string[],
  phase: number,
  alpha = 0.85,
  isShiny = false,
  bodyType: FishBodyType = 'koi',
  nowMs = performance.now(),
): void {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalAlpha = alpha;

  const wag = Math.sin(phase) * size * 0.25;
  const hueShift = (nowMs * 0.08) % 360;
  const c0 = isShiny ? `hsl(${hueShift}, 95%, 65%)` : colors[0];
  const c1 = isShiny ? `hsl(${(hueShift + 110) % 360}, 95%, 65%)` : colors[1] ?? colors[0];
  const c2 = isShiny ? `hsl(${(hueShift + 220) % 360}, 95%, 75%)` : colors[2] ?? '#ffffff';

  const grad = c.createLinearGradient(size, 0, -size * 1.4, 0);
  grad.addColorStop(0, c0);
  grad.addColorStop(1, c1);

  c.shadowBlur = isShiny ? 22 : 14;
  c.shadowColor = c0;
  c.strokeStyle = grad;
  c.fillStyle = isShiny ? 'rgba(28, 18, 52, 0.72)' : 'rgba(10, 18, 36, 0.65)';
  c.lineWidth = isShiny ? 2.4 : 2;

  switch (bodyType) {
    case 'jellyfish':
      drawJellyfish(c, size, wag, phase, c0, c1, c2);
      break;
    case 'eel':
      drawEel(c, size, phase, c0, c1, c2);
      break;
    case 'betta':
      drawBetta(c, size, wag, c0, c1, c2);
      break;
    case 'goldfish':
      drawGoldfish(c, size, wag, c0, c1, c2);
      break;
    case 'nautilus':
      drawNautilus(c, size, phase, c0, c1, c2);
      break;
    case 'arowana':
      drawArowana(c, size, wag, c0, c1, c2);
      break;
    case 'whale':
      drawWhale(c, size, wag, c0, c1, c2);
      break;
    case 'glass':
      drawGlassFish(c, size, wag, c0, c1, c2);
      break;
    case 'bream':
      drawBream(c, size, wag, c0, c1, c2);
      break;
    case 'koi':
    default:
      drawKoi(c, size, wag, c0, c1, c2);
      break;
  }

  c.restore();
}

function drawEye(c: CanvasRenderingContext2D, ex: number, ey: number, r: number): void {
  c.beginPath();
  c.arc(ex, ey, Math.max(1.5, r), 0, Math.PI * 2);
  c.fillStyle = '#ffffff';
  c.fill();
}

function drawKoi(
  c: CanvasRenderingContext2D,
  size: number,
  wag: number,
  _c0: string,
  c1: string,
  c2: string,
): void {
  // 魚身
  c.beginPath();
  c.moveTo(size, 0);
  c.quadraticCurveTo(size * 0.2, -size * 0.55, -size * 0.75, wag * 0.6);
  c.quadraticCurveTo(size * 0.2, size * 0.55, size, 0);
  c.closePath();
  c.fill();
  c.stroke();

  // 胸鰭
  c.beginPath();
  c.moveTo(size * 0.2, -size * 0.32);
  c.quadraticCurveTo(-size * 0.12, -size * 0.85, -size * 0.28, -size * 0.48 + wag * 0.2);
  c.moveTo(size * 0.2, size * 0.32);
  c.quadraticCurveTo(-size * 0.12, size * 0.85, -size * 0.28, size * 0.48 + wag * 0.2);
  c.strokeStyle = c1;
  c.lineWidth = 1.4;
  c.stroke();

  // 魚尾
  c.beginPath();
  c.moveTo(-size * 0.7, wag * 0.6);
  c.lineTo(-size * 1.38, -size * 0.44 + wag * 1.4);
  c.quadraticCurveTo(-size * 1.04, wag, -size * 1.38, size * 0.44 + wag * 1.4);
  c.closePath();
  c.strokeStyle = c1;
  c.lineWidth = 1.9;
  c.stroke();

  // 發光背脊線
  c.beginPath();
  c.moveTo(size * 0.55, 0);
  c.quadraticCurveTo(0, wag * 0.2, -size * 0.5, wag * 0.5);
  c.strokeStyle = c2;
  c.lineWidth = 1.2;
  c.stroke();

  drawEye(c, size * 0.58, -size * 0.12, size * 0.08);
}

function drawGlassFish(
  c: CanvasRenderingContext2D,
  size: number,
  wag: number,
  c0: string,
  c1: string,
  c2: string,
): void {
  c.fillStyle = 'rgba(56, 189, 248, 0.14)';
  c.beginPath();
  c.moveTo(size * 0.95, 0);
  c.quadraticCurveTo(size * 0.15, -size * 0.42, -size * 0.68, wag * 0.6);
  c.quadraticCurveTo(size * 0.15, size * 0.42, size * 0.95, 0);
  c.closePath();
  c.fill();
  c.stroke();

  // 透明骨架
  c.strokeStyle = c2;
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(size * 0.45, 0);
  c.lineTo(-size * 0.5, wag * 0.45);
  for (let i = -2; i <= 2; i++) {
    const rx = i * size * 0.15;
    c.moveTo(rx, -size * 0.18);
    c.lineTo(rx - size * 0.06, 0);
    c.lineTo(rx, size * 0.18);
  }
  c.stroke();

  c.beginPath();
  c.moveTo(-size * 0.65, wag * 0.6);
  c.lineTo(-size * 1.22, -size * 0.36 + wag * 1.2);
  c.lineTo(-size * 1.0, wag);
  c.lineTo(-size * 1.22, size * 0.36 + wag * 1.2);
  c.closePath();
  c.strokeStyle = c1;
  c.stroke();

  c.strokeStyle = c0;
  drawEye(c, size * 0.55, -size * 0.09, size * 0.085);
}

function drawBream(
  c: CanvasRenderingContext2D,
  size: number,
  wag: number,
  _c0: string,
  c1: string,
  c2: string,
): void {
  c.beginPath();
  c.moveTo(size * 0.9, 0);
  c.quadraticCurveTo(size * 0.1, -size * 0.72, -size * 0.7, wag * 0.5);
  c.quadraticCurveTo(size * 0.1, size * 0.72, size * 0.9, 0);
  c.closePath();
  c.fill();
  c.stroke();

  // 竹葉紋
  c.strokeStyle = c2;
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(size * 0.3, -size * 0.28);
  c.lineTo(size * 0.1, size * 0.28);
  c.moveTo(-size * 0.05, -size * 0.32);
  c.lineTo(-size * 0.22, size * 0.28);
  c.stroke();

  // 叉尾
  c.beginPath();
  c.moveTo(-size * 0.68, wag * 0.5);
  c.lineTo(-size * 1.32, -size * 0.48 + wag * 1.3);
  c.lineTo(-size * 0.95, wag);
  c.lineTo(-size * 1.32, size * 0.48 + wag * 1.3);
  c.closePath();
  c.strokeStyle = c1;
  c.lineWidth = 1.8;
  c.stroke();

  drawEye(c, size * 0.52, -size * 0.14, size * 0.08);
}

function drawJellyfish(
  c: CanvasRenderingContext2D,
  size: number,
  wag: number,
  phase: number,
  c0: string,
  c1: string,
  c2: string,
): void {
  const pulse = 1 + Math.sin(phase) * 0.1;
  // 傘帽
  c.beginPath();
  c.arc(size * 0.2, 0, size * 0.58 * pulse, -Math.PI / 2, Math.PI / 2, false);
  c.quadraticCurveTo(size * 0.08, 0, size * 0.2, -size * 0.58 * pulse);
  c.closePath();
  c.fillStyle = 'rgba(126, 34, 206, 0.25)';
  c.fill();
  c.strokeStyle = c0;
  c.stroke();

  // 內核微光
  c.beginPath();
  c.arc(size * 0.35, 0, size * 0.22 * pulse, 0, Math.PI * 2);
  c.strokeStyle = c2;
  c.lineWidth = 1.2;
  c.stroke();

  // 觸手
  c.strokeStyle = c1;
  c.lineWidth = 1.5;
  for (let i = -2; i <= 2; i++) {
    const ty = i * size * 0.2;
    const wave1 = Math.sin(phase + i * 0.8) * size * 0.18;
    const wave2 = Math.cos(phase + i * 0.8) * size * 0.22;
    c.beginPath();
    c.moveTo(size * 0.12, ty);
    c.bezierCurveTo(
      -size * 0.35,
      ty + wave1,
      -size * 0.82,
      ty + wave2,
      -size * 1.28,
      ty + wag * 0.9,
    );
    c.stroke();
  }
}

function drawBetta(
  c: CanvasRenderingContext2D,
  size: number,
  wag: number,
  c0: string,
  c1: string,
  c2: string,
): void {
  // 寬大薄紗尾鰭
  c.beginPath();
  c.moveTo(-size * 0.3, wag * 0.3);
  c.bezierCurveTo(
    -size * 0.85,
    -size * 1.1 + wag,
    -size * 1.5,
    -size * 0.65 + wag * 1.5,
    -size * 1.38,
    wag * 1.3,
  );
  c.bezierCurveTo(
    -size * 1.5,
    size * 0.65 + wag * 1.5,
    -size * 0.85,
    size * 1.1 + wag,
    -size * 0.3,
    wag * 0.3,
  );
  c.closePath();
  c.fillStyle = 'rgba(244, 114, 182, 0.18)';
  c.fill();
  c.strokeStyle = c1;
  c.lineWidth = 1.5;
  c.stroke();

  // 修長魚身
  c.fillStyle = 'rgba(20, 12, 32, 0.72)';
  c.strokeStyle = c0;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(size * 0.9, 0);
  c.quadraticCurveTo(size * 0.18, -size * 0.42, -size * 0.6, wag * 0.4);
  c.quadraticCurveTo(size * 0.18, size * 0.42, size * 0.9, 0);
  c.closePath();
  c.fill();
  c.stroke();

  c.beginPath();
  c.moveTo(size * 0.5, 0);
  c.lineTo(-size * 0.4, wag * 0.3);
  c.strokeStyle = c2;
  c.lineWidth = 1.1;
  c.stroke();

  drawEye(c, size * 0.52, -size * 0.1, size * 0.085);
}

function drawGoldfish(
  c: CanvasRenderingContext2D,
  size: number,
  wag: number,
  c0: string,
  c1: string,
  c2: string,
): void {
  // 圓潤身形
  c.beginPath();
  c.ellipse(size * 0.12, 0, size * 0.72, size * 0.56, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = c0;
  c.stroke();

  // 雙重飄逸尾鰭
  c.strokeStyle = c1;
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-size * 0.52, 0);
  c.quadraticCurveTo(-size * 1.1, -size * 0.78 + wag * 1.1, -size * 1.48, -size * 0.25 + wag * 1.4);
  c.quadraticCurveTo(-size * 1.08, wag * 0.7, -size * 0.52, 0);
  c.moveTo(-size * 0.52, 0);
  c.quadraticCurveTo(-size * 1.1, size * 0.78 + wag * 1.1, -size * 1.48, size * 0.25 + wag * 1.4);
  c.quadraticCurveTo(-size * 1.08, wag * 0.7, -size * 0.52, 0);
  c.stroke();

  // 金光紋
  c.beginPath();
  c.arc(size * 0.2, 0, size * 0.32, -1.1, 1.1);
  c.strokeStyle = c2;
  c.lineWidth = 1.2;
  c.stroke();

  drawEye(c, size * 0.55, -size * 0.16, size * 0.095);
}

function drawEel(
  c: CanvasRenderingContext2D,
  size: number,
  phase: number,
  c0: string,
  c1: string,
  c2: string,
): void {
  const segs = 10;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    const px = size * (0.95 - t * 2.55);
    const py = Math.sin(phase - t * 4.5) * size * (0.14 + t * 0.22);
    pts.push({ x: px, y: py });
  }

  // 外發光蛇形身體
  c.beginPath();
  c.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    c.lineTo(pts[i].x, pts[i].y);
  }
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = c1;
  c.lineWidth = size * 0.42;
  c.stroke();

  c.strokeStyle = 'rgba(10, 18, 36, 0.78)';
  c.lineWidth = size * 0.26;
  c.stroke();

  c.strokeStyle = c2;
  c.lineWidth = 1.4;
  c.stroke();

  // 頭部
  c.beginPath();
  c.arc(pts[0].x, pts[0].y, size * 0.23, 0, Math.PI * 2);
  c.fillStyle = c0;
  c.fill();
  drawEye(c, pts[0].x + size * 0.08, pts[0].y - size * 0.08, size * 0.075);
}

function drawNautilus(
  c: CanvasRenderingContext2D,
  size: number,
  phase: number,
  c0: string,
  c1: string,
  c2: string,
): void {
  // 觸鬚
  c.strokeStyle = c1;
  c.lineWidth = 1.4;
  for (let i = -2; i <= 2; i++) {
    c.beginPath();
    c.moveTo(size * 0.35, i * size * 0.12);
    c.quadraticCurveTo(
      size * 0.85,
      i * size * 0.18 + Math.sin(phase + i) * size * 0.1,
      size * 1.15,
      i * size * 0.22 + Math.cos(phase + i) * size * 0.12,
    );
    c.stroke();
  }

  // 螺殼外環
  c.beginPath();
  c.arc(-size * 0.1, 0, size * 0.62, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = c0;
  c.lineWidth = 2.2;
  c.stroke();

  // 黃金螺旋線
  c.beginPath();
  for (let a = 0; a < Math.PI * 4.2; a += 0.25) {
    const rad = (a / (Math.PI * 4.2)) * size * 0.56;
    const sx = -size * 0.1 + Math.cos(a) * rad;
    const sy = Math.sin(a) * rad;
    if (a === 0) c.moveTo(sx, sy);
    else c.lineTo(sx, sy);
  }
  c.strokeStyle = c2;
  c.lineWidth = 1.4;
  c.stroke();

  drawEye(c, size * 0.42, -size * 0.18, size * 0.08);
}

function drawArowana(
  c: CanvasRenderingContext2D,
  size: number,
  wag: number,
  c0: string,
  c1: string,
  c2: string,
): void {
  // 修長龍魚身
  c.beginPath();
  c.moveTo(size * 1.15, 0);
  c.quadraticCurveTo(size * 0.25, -size * 0.4, -size * 1.05, wag * 0.7);
  c.quadraticCurveTo(size * 0.25, size * 0.4, size * 1.15, 0);
  c.closePath();
  c.fill();
  c.strokeStyle = c0;
  c.lineWidth = 2.2;
  c.stroke();

  // 龍鬚
  c.beginPath();
  c.moveTo(size * 1.08, -size * 0.06);
  c.quadraticCurveTo(size * 1.42, -size * 0.35 + wag * 0.3, size * 1.56, -size * 0.18);
  c.moveTo(size * 1.08, size * 0.06);
  c.quadraticCurveTo(size * 1.42, size * 0.35 + wag * 0.3, size * 1.56, size * 0.18);
  c.strokeStyle = c2;
  c.lineWidth = 1.5;
  c.stroke();

  // 扇形尾
  c.beginPath();
  c.moveTo(-size * 1.0, wag * 0.7);
  c.lineTo(-size * 1.58, -size * 0.36 + wag * 1.3);
  c.quadraticCurveTo(-size * 1.38, wag, -size * 1.58, size * 0.36 + wag * 1.3);
  c.closePath();
  c.strokeStyle = c1;
  c.lineWidth = 2;
  c.stroke();

  // 太極脊線
  c.beginPath();
  c.moveTo(size * 0.78, 0);
  c.quadraticCurveTo(-size * 0.1, wag * 0.3, -size * 0.85, wag * 0.6);
  c.strokeStyle = c2;
  c.lineWidth = 1.5;
  c.stroke();

  drawEye(c, size * 0.76, -size * 0.11, size * 0.085);
}

function drawWhale(
  c: CanvasRenderingContext2D,
  size: number,
  wag: number,
  c0: string,
  c1: string,
  c2: string,
): void {
  // 寬圓鯨首與流線體
  c.beginPath();
  c.moveTo(size * 1.05, 0);
  c.bezierCurveTo(size * 0.95, -size * 0.68, 0, -size * 0.62, -size * 0.92, wag * 0.55);
  c.bezierCurveTo(0, size * 0.62, size * 0.95, size * 0.68, size * 1.05, 0);
  c.closePath();
  c.fill();
  c.strokeStyle = c0;
  c.lineWidth = 2.4;
  c.stroke();

  // 側鰭
  c.beginPath();
  c.moveTo(size * 0.25, -size * 0.42);
  c.quadraticCurveTo(-size * 0.15, -size * 1.05, -size * 0.32, -size * 0.62 + wag * 0.25);
  c.moveTo(size * 0.25, size * 0.42);
  c.quadraticCurveTo(-size * 0.15, size * 1.05, -size * 0.32, size * 0.62 + wag * 0.25);
  c.strokeStyle = c1;
  c.lineWidth = 2;
  c.stroke();

  // 水平鯨尾
  c.beginPath();
  c.moveTo(-size * 0.88, wag * 0.55);
  c.quadraticCurveTo(-size * 1.25, -size * 0.52 + wag * 1.2, -size * 1.52, -size * 0.68 + wag * 1.35);
  c.quadraticCurveTo(-size * 1.22, wag * 1.05, -size * 1.52, size * 0.68 + wag * 1.35);
  c.quadraticCurveTo(-size * 1.25, size * 0.52 + wag * 1.2, -size * 0.88, wag * 0.55);
  c.closePath();
  c.strokeStyle = c1;
  c.stroke();

  // 極光星點脊線
  c.strokeStyle = c2;
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(size * 0.65, 0);
  c.quadraticCurveTo(-size * 0.1, wag * 0.22, -size * 0.72, wag * 0.45);
  c.stroke();

  drawEye(c, size * 0.62, -size * 0.22, size * 0.08);
}

import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  key: string,
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  textureCache.set(key, tex);
  return tex;
}

export function getCheckerTileTexture(
  colorA: string,
  colorB: string,
  repeatX = 6,
  repeatY = 6
): THREE.CanvasTexture {
  const key = `checker_${colorA}_${colorB}_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 256);
  const half = 128;
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 0, half, half);
  ctx.fillRect(half, half, half, half);

  // Subtle tile bevel and grout for tactile ceramic look
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, half - 4, half - 4);
  ctx.strokeRect(half + 2, 2, half - 4, half - 4);
  ctx.strokeRect(2, half + 2, half - 4, half - 4);
  ctx.strokeRect(half + 2, half + 2, half - 4, half - 4);

  // Soft glossy highlight corner
  const grad = ctx.createLinearGradient(0, 0, half, half);
  grad.addColorStop(0, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(4, 4, half - 8, half - 8);
  ctx.fillRect(half + 4, half + 4, half - 8, half - 8);

  return finalizeTexture(key, canvas, repeatX, repeatY);
}

export function getWoodPlankTexture(base = '#c0824a', dark = '#8f582b'): THREE.CanvasTexture {
  const key = `wood_${base}_${dark}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 64) {
    ctx.fillStyle = y % 128 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y, 256, 62);
    ctx.fillStyle = dark;
    ctx.fillRect(0, y + 61, 256, 3);
    // Subtle grain streaks
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = 'rgba(0,0,0,0.045)';
      ctx.fillRect(0, y + 8 + i * 9, 256, 2);
    }
  }
  return finalizeTexture(key, canvas, 1, 1);
}

export function getStripedAwningTexture(colorA: string, colorB: string): THREE.CanvasTexture {
  const key = `awning_${colorA}_${colorB}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 128);
  const stripeW = 32;
  for (let x = 0; x < 256; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? colorA : colorB;
    ctx.fillRect(x, 0, stripeW, 128);
  }
  // Subtle fabric bottom shadow
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,255,255,0.14)');
  grad.addColorStop(0.8, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  return finalizeTexture(key, canvas, 2, 1);
}

export function getGroundTexture(baseColor: string, style: 'grass' | 'sand'): THREE.CanvasTexture {
  const key = `ground_${baseColor}_${style}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  if (style === 'grass') {
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    // Soft dappled meadow patches
    for (let i = 0; i < 42; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 18 + rand() * 34;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,205,0.10)' : 'rgba(22,101,52,0.08)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Delicate grass blades
    ctx.strokeStyle = 'rgba(22,101,52,0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 120; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (rand() - 0.5) * 6, y - 5, x + (rand() - 0.5) * 10, y - 9);
      ctx.stroke();
    }
    // Occasional tiny wildflowers for cozy storybook charm
    const flowerColors = ['#fef08a', '#ffffff', '#fbcfe8'];
    for (let i = 0; i < 10; i++) {
      const x = rand() * 240 + 8;
      const y = rand() * 240 + 8;
      ctx.fillStyle = flowerColors[i % flowerColors.length];
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Warm beach sand ripples & specks
    for (let y = 0; y < 256; y += 24) {
      ctx.strokeStyle = 'rgba(217,155,70,0.18)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(80, y + 6, 176, y - 6, 256, y);
      ctx.stroke();
    }
    for (let i = 0; i < 220; i++) {
      const x = (i * 53) % 256;
      const y = (i * 97) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(180,120,60,0.12)';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  return finalizeTexture(key, canvas, 10, 10);
}

export function getCobbleTexture(): THREE.CanvasTexture {
  const key = 'cobble_path';
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#c8b69e';
  ctx.fillRect(0, 0, 256, 256);

  const colors = ['#dfd0bc', '#d4c3ac', '#e6dac8', '#ccb9a0'];
  let idx = 0;
  for (let row = 0; row < 4; row++) {
    const offset = row % 2 === 0 ? 0 : 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + offset;
      const y = row * 64;
      ctx.fillStyle = colors[idx % colors.length];
      idx++;
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 4, 56, 56, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(100,80,60,0.15)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  return finalizeTexture(key, canvas, 2, 2);
}

export function getSoilTexture(): THREE.CanvasTexture {
  const key = 'soil_furrows';
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#6d4423';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 22) {
    ctx.fillStyle = '#533118';
    ctx.fillRect(0, y, 128, 8);
    ctx.fillStyle = '#82542e';
    ctx.fillRect(0, y + 8, 128, 5);
  }
  return finalizeTexture(key, canvas, 1, 1);
}

export function getSkyBackdropTexture(topColor: string, bottomColor: string): THREE.CanvasTexture {
  const key = `sky_${topColor}_${bottomColor}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [canvas, ctx] = makeCanvas(64, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, topColor);
  grad.addColorStop(0.65, bottomColor);
  grad.addColorStop(1, '#fffaf0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function getRingTexture(color = '#facc15'): THREE.CanvasTexture {
  const key = `ring_${color}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = color;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(64, 64, 42, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function getCowSpotTexture(): THREE.CanvasTexture {
  const key = 'cow_spots';
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#2d2926';
  const spots = [
    [28, 36, 18, 14],
    [82, 26, 22, 16],
    [66, 82, 24, 18],
    [18, 96, 14, 12],
    [104, 72, 15, 13],
  ];
  for (const [x, y, rx, ry] of spots) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(key, canvas, 1, 1);
}

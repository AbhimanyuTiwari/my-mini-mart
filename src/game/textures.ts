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

/**
 * Crisp My Mini Mart-style painted floor unlock decal.
 * Mutates the passed canvas in place so dynamic CanvasTextures stay allocation-free.
 */
export function drawUnlockPadCanvas(
  canvas: HTMLCanvasElement,
  emoji: string,
  name: string,
  remainingText: string,
  progress01: number,
  affordable: boolean,
  sublabel = ''
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const p = Math.max(0, Math.min(1, progress01));
  const pad = 12;
  const rw = w - pad * 2;
  const rh = h - pad * 2;
  const radius = 26;

  // Base rounded mat
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, pad, rw, rh, radius);
  ctx.fillStyle = affordable ? 'rgba(22, 163, 74, 0.28)' : 'rgba(55, 42, 28, 0.42)';
  ctx.fill();
  ctx.clip();

  // Rising fill bar representing partial payment progress
  if (p > 0.001) {
    const fillH = rh * p;
    const grad = ctx.createLinearGradient(0, pad + rh - fillH, 0, pad + rh);
    grad.addColorStop(0, '#4ade80');
    grad.addColorStop(1, '#16a34a');
    ctx.fillStyle = grad;
    ctx.fillRect(pad, pad + rh - fillH, rw, fillH);
  }
  ctx.restore();

  // Crisp white corner-bracket border (inspired by My Mini Mart)
  const bLen = 40;
  ctx.strokeStyle = affordable ? '#fef08a' : '#ffffff';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const corners: [number, number, number, number][] = [
    [pad, pad, 1, 1],
    [pad + rw, pad, -1, 1],
    [pad, pad + rh, 1, -1],
    [pad + rw, pad + rh, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * bLen, cy);
    ctx.lineTo(cx + sx * 14, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy + sy * 14);
    ctx.lineTo(cx, cy + sy * bLen);
    ctx.stroke();
  }

  // Subtle dashed inner outline
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.roundRect(pad + 10, pad + 10, rw - 20, rh - 20, radius - 8);
  ctx.stroke();
  ctx.restore();

  // Centered emoji icon + label + optional recipe hint + price
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (sublabel) {
    ctx.font = '50px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.fillText(emoji, w / 2, 52);

    ctx.font = '800 24px "Fredoka", "Nunito", sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#1f2937';
    ctx.strokeText(name, w / 2, 98);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, w / 2, 98);

    ctx.font = '800 20px "Fredoka", "Nunito", "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#1f2937';
    ctx.strokeText(sublabel, w / 2, 128);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(sublabel, w / 2, 128);
  } else {
    ctx.font = '60px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.fillText(emoji, w / 2, 64);

    // Station name with crisp dark outline
    ctx.font = '800 26px "Fredoka", "Nunito", sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#1f2937';
    ctx.strokeText(name, w / 2, 118);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, w / 2, 118);
  }

  // Green cash bill icon + remaining price
  const priceY = sublabel ? 168 : 160;
  ctx.font = '800 32px "Fredoka", "Nunito", sans-serif';
  const priceW = ctx.measureText(remainingText).width;
  const billW = 38;
  const gap = 10;
  const totalW = billW + gap + priceW;
  const startX = (w - totalW) / 2;

  // Mini green bill
  ctx.save();
  ctx.translate(startX + billW / 2, priceY);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#16a34a';
  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-18, -11, 36, 22, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#86efac';
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#1f2937';
  ctx.strokeText(remainingText, startX + billW + gap, priceY + 2);
  ctx.fillStyle = affordable ? '#fef08a' : '#ffffff';
  ctx.fillText(remainingText, startX + billW + gap, priceY + 2);
}

/**
 * Cached wooden-bordered sign displaying a product emoji on the back of shelves.
 */
export function getProductSignTexture(emoji: string, accentColor: string): THREE.CanvasTexture {
  const key = `prod_sign_${emoji}_${accentColor}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [canvas, ctx] = makeCanvas(128, 128);

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.roundRect(0, 0, 128, 128, 20);
  ctx.fill();

  ctx.fillStyle = '#fffdf8';
  ctx.beginPath();
  ctx.roundRect(10, 10, 108, 108, 14);
  ctx.fill();

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(16, 16, 96, 96, 10);
  ctx.stroke();

  if (emoji) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '72px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.fillText(emoji, 64, 68);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function getFloorMatTexture(
  fillColor: string,
  borderColor: string,
  icon?: string
): THREE.CanvasTexture {
  const key = `floor_mat_${fillColor}_${borderColor}_${icon ?? ''}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [canvas, ctx] = makeCanvas(192, 192);
  ctx.clearRect(0, 0, 192, 192);

  ctx.fillStyle = fillColor;
  ctx.beginPath();
  ctx.roundRect(16, 16, 160, 160, 32);
  ctx.fill();

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 10;
  ctx.setLineDash([22, 14]);
  ctx.beginPath();
  ctx.roundRect(18, 18, 156, 156, 30);
  ctx.stroke();
  ctx.setLineDash([]);

  if (icon) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.72;
    ctx.font = '56px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.fillText(icon, 96, 98);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}


/**
 * Warm bright supermarket indoor flooring with broad alternating lanes & subtle ceramic grout.
 */
export function getStoreFloorTexture(
  colorA: string,
  colorB: string,
  repeatX = 4,
  repeatY = 5
): THREE.CanvasTexture {
  const key = `store_floor_${colorA}_${colorB}_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 256);

  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 0, 256, 128);

  // Subtle vertical ceramic seams
  ctx.strokeStyle = 'rgba(120, 90, 50, 0.08)';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 256; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  // Gentle floor sheen
  const sheen = ctx.createLinearGradient(0, 0, 0, 256);
  sheen.addColorStop(0, 'rgba(255,255,255,0.14)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(255,255,255,0.10)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 256, 256);

  return finalizeTexture(key, canvas, repeatX, repeatY);
}

/**
 * Crisp glowing supermarket fascia signboard mounted above the back storefront wall.
 */
export function getStoreSignTexture(storeName: string, accentColor: string): THREE.CanvasTexture {
  const key = `store_sign_${storeName}_${accentColor}`;
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [canvas, ctx] = makeCanvas(512, 128);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(0, 0, 512, 128, 22);
  ctx.fill();

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.roundRect(10, 10, 492, 108, 16);
  ctx.fill();

  // Blue retail accent strip along bottom inside frame
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.roundRect(10, 96, 492, 22, [0, 0, 16, 16]);
  ctx.fill();

  const label = storeName.toUpperCase();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 40px "Fredoka", "Nunito", sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.strokeText(`🛒 ${label}`, 256, 56);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`🛒 ${label}`, 256, 56);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Iconic red-and-white striped supermarket parking curb texture.
 */
export function getParkingCurbTexture(): THREE.CanvasTexture {
  const key = 'parking_curb';
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 64);
  const seg = 64;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#ffffff';
    ctx.fillRect(i * seg, 0, seg, 64);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(0, 50, 256, 14);
  return finalizeTexture(key, canvas, 6, 1);
}

/**
 * Clean dark-gray asphalt street texture with crisp white dashed lane dividers.
 */
export function getRoadTexture(): THREE.CanvasTexture {
  const key = 'asphalt_road';
  if (textureCache.has(key)) return textureCache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle asphalt grain
  for (let i = 0; i < 240; i++) {
    const x = (i * 73) % 256;
    const y = (i * 131) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.08)';
    ctx.fillRect(x, y, 3, 3);
  }

  // Crisp white dashed center line
  ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.fillRect(28, 120, 92, 16);
  ctx.fillRect(156, 120, 92, 16);

  return finalizeTexture(key, canvas, 5, 1);
}


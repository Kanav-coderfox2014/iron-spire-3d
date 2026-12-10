import * as THREE from 'three';

let cachedFloorTex: THREE.CanvasTexture | null = null;
let cachedBumpTex: THREE.CanvasTexture | null = null;
let cachedShadowTex: THREE.CanvasTexture | null = null;
let cachedCarbonTex: THREE.CanvasTexture | null = null;

export function getFloorMetalTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedFloorTex) return cachedFloorTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2A3342';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle industrial brushed grain
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 12 + Math.random() * 44;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, w, 1.5);
  }

  // Steel plate grid seams & rivets
  ctx.strokeStyle = '#121822';
  ctx.lineWidth = 4;
  for (let p = 0; p <= 512; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  // Corner bolts + amber/cyan tactical inlay accents
  ctx.fillStyle = '#526078';
  for (let gx = 0; gx < 512; gx += 128) {
    for (let gy = 0; gy < 512; gy += 128) {
      ctx.fillRect(gx + 10, gy + 10, 5, 5);
      ctx.fillRect(gx + 113, gy + 10, 5, 5);
      ctx.fillRect(gx + 10, gy + 113, 5, 5);
      ctx.fillRect(gx + 113, gy + 113, 5, 5);
    }
  }

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(16, 16, 480, 480);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(144, 144, 224, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 12);
  tex.anisotropy = maxAniso;
  cachedFloorTex = tex;
  return tex;
}

export function getMetalBumpTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedBumpTex) return cachedBumpTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 900; i++) {
    const shade = 100 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 18, 1.5);
  }
  ctx.strokeStyle = '#303030';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 128, 128);
  ctx.strokeRect(128, 128, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.anisotropy = maxAniso;
  cachedBumpTex = tex;
  return tex;
}

export function getCarbonWeaveTexture(): THREE.CanvasTexture {
  if (cachedCarbonTex) return cachedCarbonTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#707070';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#989898';
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      if ((x + y) % 16 === 0) {
        ctx.fillRect(x, y, 6, 3);
      } else {
        ctx.fillRect(x, y, 3, 6);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  cachedCarbonTex = tex;
  return tex;
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  cachedShadowTex = tex;
  return tex;
}

export function createPatternedArmorTexture(
  skinId: string,
  primary: string,
  secondary: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = secondary;
  ctx.strokeStyle = secondary;

  if (skinId.includes('hazard') || skinId === 'chevron') {
    for (let i = -256; i < 512; i += 36) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 18, 0);
      ctx.lineTo(i + 146, 256);
      ctx.lineTo(i + 128, 256);
      ctx.closePath();
      ctx.fill();
    }
  } else if (skinId.includes('circuit') || skinId === 'hex') {
    ctx.lineWidth = 4;
    for (let y = 24; y < 256; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(90, y);
      ctx.lineTo(128, y + 20);
      ctx.lineTo(256, y + 20);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(90, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skinId.includes('arctic') || skinId === 'split') {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(140, 0);
    ctx.lineTo(90, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();
  } else if (skinId.includes('molten') || skinId === 'reactor') {
    ctx.lineWidth = 6;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 36, 0);
      ctx.lineTo(i * 36 + 24, 128);
      ctx.lineTo(i * 36 - 12, 256);
      ctx.stroke();
    }
  } else {
    // Ribbed / metallic racing stripes
    ctx.fillRect(0, 108, 256, 18);
    ctx.fillRect(0, 134, 256, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

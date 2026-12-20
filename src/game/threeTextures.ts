import * as THREE from 'three';
import { MaterialType, SkinId } from './types';

let cachedFloorTex: THREE.CanvasTexture | null = null;
let cachedGrassTex: THREE.CanvasTexture | null = null;
let cachedBuildingWallTex: THREE.CanvasTexture | null = null;
let cachedRoofShingleTex: THREE.CanvasTexture | null = null;
let cachedWoodenPorchTex: THREE.CanvasTexture | null = null;
let cachedTreeBarkTex: THREE.CanvasTexture | null = null;
let cachedFoliageTex: THREE.CanvasTexture | null = null;
let cachedBumpTex: THREE.CanvasTexture | null = null;
let cachedShadowTex: THREE.CanvasTexture | null = null;
let cachedCarbonTex: THREE.CanvasTexture | null = null;
let cachedStormTex: THREE.CanvasTexture | null = null;
let cachedLobbyPedestalTex: THREE.CanvasTexture | null = null;
let cachedRoadTex: THREE.CanvasTexture | null = null;
let cachedClockTex: THREE.CanvasTexture | null = null;
let cachedCobbleTex: THREE.CanvasTexture | null = null;
let cachedCitadelStoneTex: THREE.CanvasTexture | null = null;
const cachedBuildTex: Partial<Record<MaterialType, THREE.CanvasTexture>> = {};

export function getGrassTerrainTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedGrassTex) return cachedGrassTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5FCF52';
  ctx.fillRect(0, 0, 512, 512);

  // Tileable soft sunlit meadow & clover patches (wrapped across edges for zero seams)
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 18 + Math.random() * 34;
    const light = i % 2 === 0;
    for (const ox of [-512, 0, 512]) {
      for (const oy of [-512, 0, 512]) {
        const px = x + ox;
        const py = y + oy;
        if (px + r < 0 || px - r > 512 || py + r < 0 || py - r > 512) continue;
        const g = ctx.createRadialGradient(px, py, 2, px, py, r);
        g.addColorStop(0, light ? 'rgba(218, 255, 170, 0.14)' : 'rgba(26, 114, 34, 0.10)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.lineCap = 'round';
  for (let i = 0; i < 950; i++) {
    const x = Math.random() * 512;
    const y = 8 + Math.random() * 496;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(235, 255, 190, 0.15)' : 'rgba(20, 88, 28, 0.10)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 3.5, y - 5 - Math.random() * 5);
    ctx.stroke();
  }

  // Tiny scattered meadow wildflowers
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.34)' : 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.arc(10 + Math.random() * 492, 10 + Math.random() * 492, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.repeat.set(36, 36);
  tex.anisotropy = maxAniso;
  cachedGrassTex = tex;
  return tex;
}

export function getBuildingWallTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedBuildingWallTex) return cachedBuildingWallTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Warm stylized clapboard siding + stone wainscot base
  const wallGrad = ctx.createLinearGradient(0, 0, 0, 512);
  wallGrad.addColorStop(0, '#F8FAFC');
  wallGrad.addColorStop(0.7, '#E2E8F0');
  wallGrad.addColorStop(1, '#CBD5E1');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Horizontal clapboard siding lines
  for (let row = 0; row < 14; row++) {
    const y = row * 36;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.fillRect(0, y + 2, 512, 3);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(0, y, 512, 2);
  }

  // Stone foundation wainscot
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(0, 420, 512, 92);
  for (let bx = 0; bx < 512; bx += 64) {
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, 424, 64, 42);
    ctx.strokeRect((bx + 32) % 512, 466, 64, 44);
  }

  // Detailed framed paned windows + decorative shutters
  for (let wx = 44; wx < 480; wx += 116) {
    // Shutters
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(wx - 16, 154, 14, 86);
    ctx.fillRect(wx + 56, 154, 14, 86);
    // Frame
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(wx - 4, 150, 62, 90);
    // Glass
    const winGrad = ctx.createLinearGradient(wx, 156, wx + 54, 232);
    winGrad.addColorStop(0, '#BAE6FD');
    winGrad.addColorStop(0.6, '#38BDF8');
    winGrad.addColorStop(1, '#0284C7');
    ctx.fillStyle = winGrad;
    ctx.fillRect(wx, 156, 54, 78);
    // Window crossbars & specular highlight
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(wx + 25, 156, 4, 78);
    ctx.fillRect(wx, 193, 54, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(wx + 6, 162, 12, 24);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.repeat.set(2, 1);
  tex.anisotropy = maxAniso;
  cachedBuildingWallTex = tex;
  return tex;
}

export function getRoofShingleTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedRoofShingleTex) return cachedRoofShingleTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 10; row++) {
    const y = row * 26;
    const off = (row % 2) * 20;
    for (let x = -24; x < 260; x += 40) {
      ctx.fillStyle = (row + Math.floor(x / 40)) % 2 === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.16)';
      ctx.fillRect(x + off, y + 2, 36, 22);
      ctx.fillStyle = 'rgba(15,23,42,0.26)';
      ctx.fillRect(x + off, y + 23, 38, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAniso;
  cachedRoofShingleTex = tex;
  return tex;
}

export function getWoodenPorchTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedWoodenPorchTex) return cachedWoodenPorchTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#B87A4B';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    ctx.fillStyle = y % 48 === 0 ? '#C48453' : '#AD6F41';
    ctx.fillRect(0, y, 256, 21);
    ctx.fillStyle = '#6E4222';
    ctx.fillRect(0, y + 21, 256, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAniso;
  cachedWoodenPorchTex = tex;
  return tex;
}

export function getTreeBarkTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedTreeBarkTex) return cachedTreeBarkTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7A4928';
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 256;
    ctx.fillStyle = i % 2 === 0 ? '#5C3419' : '#955E38';
    ctx.fillRect(x, y, 4 + Math.random() * 5, 22 + Math.random() * 44);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  cachedTreeBarkTex = tex;
  return tex;
}

export function getFoliageTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedFoliageTex) return cachedFoliageTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#D9F99D';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 190; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 10 + Math.random() * 18;
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(255,255,255,0.22)' : i % 3 === 1 ? 'rgba(132,204,22,0.18)' : 'rgba(22,101,52,0.2)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  cachedFoliageTex = tex;
  return tex;
}

export function getBuildMaterialTexture(material: MaterialType, maxAniso = 4): THREE.CanvasTexture {
  const existing = cachedBuildTex[material];
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  if (material === 'wood') {
    ctx.fillStyle = '#D9822B';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? '#E3933D' : '#C77221';
      ctx.fillRect(0, y, 256, 30);
      ctx.fillStyle = '#7C3F10';
      ctx.fillRect(0, y + 29, 256, 3);
      ctx.fillStyle = 'rgba(92, 45, 10, 0.25)';
      ctx.fillRect((y * 3) % 190, y + 10, 48, 4);
    }
    ctx.strokeStyle = '#924D14';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 240);
  } else if (material === 'brick') {
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row++) {
      const y = row * 32;
      const off = (row % 2) * 32;
      for (let x = -32; x < 256; x += 64) {
        ctx.fillStyle = (row + Math.floor(x / 64)) % 2 === 0 ? '#C85A40' : '#B44B34';
        ctx.fillRect(x + off + 3, y + 3, 58, 26);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(x + off + 3, y + 3, 58, 4);
      }
    }
  } else {
    ctx.fillStyle = '#64748B';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 244, 244);
    ctx.strokeRect(6, 128, 244, 2);
    ctx.strokeRect(128, 6, 2, 244);
    ctx.fillStyle = '#94A3B8';
    for (const rx of [22, 114, 142, 234]) {
      for (const ry of [22, 114, 142, 234]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  cachedBuildTex[material] = tex;
  return tex;
}

export function getStormWallTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedStormTex) return cachedStormTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#A855F7');
  grad.addColorStop(0.5, '#7E22CE');
  grad.addColorStop(1, '#C084FC');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(243, 232, 255, 0.35)';
  ctx.lineWidth = 2;
  for (let i = -256; i < 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 80, 256);
    ctx.stroke();
  }
  for (let y = 0; y < 256; y += 24) {
    ctx.fillStyle = 'rgba(216, 180, 254, 0.16)';
    ctx.fillRect(0, y, 256, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 2);
  tex.anisotropy = maxAniso;
  cachedStormTex = tex;
  return tex;
}

export function getFloorMetalTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedFloorTex) return cachedFloorTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 12 + Math.random() * 40;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.06)';
    ctx.fillRect(x, y, w, 2);
  }

  ctx.strokeStyle = '#64748B';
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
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
    const shade = 95 + Math.floor(Math.random() * 65);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 8, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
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

export function createWholeSkinSuitTexture(
  skinId: SkinId,
  primary: string,
  secondary: string,
  accent: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Base vertical fabric gradient (light shoulder highlight -> deeper waist shadow)
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 256);
  baseGrad.addColorStop(0, primary);
  baseGrad.addColorStop(0.55, primary);
  baseGrad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 256, 256);
  const shadeGrad = ctx.createLinearGradient(0, 0, 0, 256);
  shadeGrad.addColorStop(0, 'rgba(255,255,255,0.12)');
  shadeGrad.addColorStop(0.45, 'rgba(255,255,255,0.0)');
  shadeGrad.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = shadeGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Anatomical pectoral & torso side contour shading
  for (const cx of [88, 168]) {
    const pec = ctx.createRadialGradient(cx, 78, 4, cx, 86, 46);
    pec.addColorStop(0, 'rgba(255,255,255,0.14)');
    pec.addColorStop(0.65, 'rgba(0,0,0,0.05)');
    pec.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pec;
    ctx.beginPath();
    ctx.arc(cx, 84, 46, 0, Math.PI * 2);
    ctx.fill();
  }
  const ribShadeL = ctx.createLinearGradient(0, 0, 46, 0);
  ribShadeL.addColorStop(0, 'rgba(0,0,0,0.18)');
  ribShadeL.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = ribShadeL;
  ctx.fillRect(0, 0, 46, 256);
  const ribShadeR = ctx.createLinearGradient(210, 0, 256, 0);
  ribShadeR.addColorStop(0, 'rgba(0,0,0,0)');
  ribShadeR.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = ribShadeR;
  ctx.fillRect(210, 0, 46, 256);

  if (skinId === 'jonesy_default') {
    // Sleeveless olive tactical tank with shoulder seams, webbing straps, & field pocket
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(32, 26);
    ctx.lineTo(224, 26);
    ctx.stroke();

    // Subtle fabric fold wrinkles
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2.5;
    for (let y = 138; y < 194; y += 14) {
      ctx.beginPath();
      ctx.moveTo(40, y);
      ctx.quadraticCurveTo(128, y + 6, 216, y);
      ctx.stroke();
    }

    // Tactical chest harness straps + metal D-rings + chest pocket
    ctx.fillStyle = '#364028';
    ctx.fillRect(54, 0, 18, 256);
    ctx.fillRect(184, 0, 18, 256);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(56, 84, 14, 7);
    ctx.fillRect(186, 84, 14, 7);
    ctx.fillStyle = '#445034';
    ctx.fillRect(144, 72, 34, 36);
    ctx.fillStyle = '#2B3321';
    ctx.fillRect(144, 72, 34, 10);

    // Waistband trim
    ctx.fillStyle = '#3F4A31';
    ctx.fillRect(0, 198, 256, 22);
  } else if (skinId === 'midas') {
    // Crisp white collared dress shirt + tailored black vest + black necktie + silver tie clip
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, 256, 256);
    // Side/back shading on white shirt
    const shirtShade = ctx.createLinearGradient(0, 0, 256, 0);
    shirtShade.addColorStop(0, 'rgba(15,23,42,0.16)');
    shirtShade.addColorStop(0.25, 'rgba(255,255,255,0)');
    shirtShade.addColorStop(0.75, 'rgba(255,255,255,0)');
    shirtShade.addColorStop(1, 'rgba(15,23,42,0.16)');
    ctx.fillStyle = shirtShade;
    ctx.fillRect(0, 0, 256, 256);

    // Black tailored vest front (V-neck opening showing white shirt & tie)
    ctx.fillStyle = '#18181B';
    ctx.fillRect(46, 28, 164, 210);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(94, 0);
    ctx.lineTo(162, 0);
    ctx.lineTo(128, 92);
    ctx.closePath();
    ctx.fill();

    // Black tie & silver tie bar
    ctx.fillStyle = '#09090B';
    ctx.beginPath();
    ctx.moveTo(122, 16);
    ctx.lineTo(134, 16);
    ctx.lineTo(138, 128);
    ctx.lineTo(128, 146);
    ctx.lineTo(118, 128);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(118, 72, 20, 4);

    // Vest buttons & golden shoulder holster straps
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(58, 0, 12, 172);
    ctx.fillRect(186, 0, 12, 172);
    ctx.fillStyle = '#52525B';
    for (const by of [112, 140, 168]) {
      ctx.beginPath();
      ctx.arc(128, by, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skinId === 'crimson_vanguard') {
    // Segmented metallic crimson & gold armor plating + cyan circular chest core
    ctx.fillStyle = '#991B1B';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(28, 22, 200, 150);
    // Gold collar & abdominal ribs
    ctx.fillStyle = '#EAB308';
    ctx.fillRect(74, 10, 108, 22);
    ctx.fillRect(56, 134, 48, 14);
    ctx.fillRect(152, 134, 48, 14);
    ctx.fillRect(62, 162, 42, 12);
    ctx.fillRect(152, 162, 42, 12);
    // Dark panel grooves
    ctx.strokeStyle = '#450A0A';
    ctx.lineWidth = 4;
    ctx.strokeRect(44, 34, 168, 92);
    // Glowing cyan circular arc reactor
    const glow = ctx.createRadialGradient(128, 80, 4, 128, 80, 32);
    glow.addColorStop(0, '#FFFFFF');
    glow.addColorStop(0.45, '#38BDF8');
    glow.addColorStop(0.8, '#0284C7');
    glow.addColorStop(1, 'rgba(2,132,199,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(128, 80, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(128, 80, 19, 0, Math.PI * 2);
    ctx.stroke();
  } else if (skinId === 'paragon_cape') {
    // Cobalt textured hero suit + diamond crimson-yellow chest shield + gold belt trim
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    for (let y = 16; y < 256; y += 14) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    // Iconic pentagonal shield emblem on chest
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(92, 54);
    ctx.lineTo(164, 54);
    ctx.lineTo(178, 82);
    ctx.lineTo(128, 128);
    ctx.lineTo(78, 82);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 6;
    ctx.stroke();
    // Stylized S-ribbon inside crest
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(98, 66, 60, 11);
    ctx.fillRect(98, 86, 60, 11);
    ctx.fillRect(108, 104, 40, 10);
    // Gold belt
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0, 198, 256, 20);
  } else if (skinId === 'azure_mystic') {
    // Sleek white-silver armored bodysuit with blue side cutouts
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(36, 42, 42, 92);
    ctx.fillRect(178, 42, 42, 92);
    // Cobalt side cutouts near ribs
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(0, 110, 48, 84);
    ctx.fillRect(208, 110, 48, 84);
    // Gold skull medallion belt line
    ctx.fillStyle = '#D97706';
    ctx.fillRect(0, 192, 256, 22);
    ctx.fillStyle = '#FDE047';
    for (let x = 16; x < 256; x += 40) {
      ctx.beginPath();
      ctx.arc(x, 203, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skinId === 'stw_commando') {
    // Tactical charcoal tank + utility webbing + ammo pouches
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#475569';
    ctx.fillRect(62, 0, 18, 256);
    ctx.fillRect(176, 0, 18, 256);
    ctx.fillStyle = '#D97706';
    ctx.fillRect(116, 46, 24, 34);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(121, 52, 14, 18);
  } else if (skinId === 'citadel_warden') {
    // Dark pinstripe open-hem varsity shirt over graphic tee
    ctx.fillStyle = '#18181B';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    for (let x = 14; x < 256; x += 22) {
      ctx.fillRect(x, 0, 2, 256);
    }
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(102, 16, 52, 190);
    ctx.fillStyle = '#EC4899';
    ctx.beginPath();
    ctx.arc(128, 86, 16, 0, Math.PI * 2);
    ctx.fill();
  } else if (skinId === 'constructor_penny') {
    // Brown leather cropped jacket over charcoal knit shirt + tool harness
    ctx.fillStyle = '#78350F';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(88, 12, 80, 196);
    ctx.fillStyle = '#B45309';
    ctx.fillRect(34, 36, 44, 140);
    ctx.fillRect(178, 36, 44, 140);
    ctx.fillStyle = '#DC2626';
    for (let x = 24; x < 236; x += 24) {
      ctx.fillRect(x, 200, 14, 24);
    }
  } else if (skinId === 'brite_bomber') {
    // Vibrant rainbow llama diagonal splash + crisp stitched jacket seam
    const cols = ['#EC4899', '#FACC15', '#22D3EE', '#A855F7'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = cols[i];
      ctx.beginPath();
      ctx.moveTo(0, 75 + i * 24);
      ctx.lineTo(256, 45 + i * 24);
      ctx.lineTo(256, 62 + i * 24);
      ctx.lineTo(0, 92 + i * 24);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(128, 132, 22, 0, Math.PI * 2);
    ctx.fill();
  } else if (skinId === 'drift') {
    // White & black tactical jacket with pink/gold rift trim + front zipper seam
    ctx.fillStyle = secondary;
    ctx.fillRect(0, 168, 256, 88);
    ctx.fillStyle = accent;
    ctx.fillRect(118, 0, 20, 256);
    ctx.fillStyle = '#EAB308';
    ctx.fillRect(0, 160, 256, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(126, 0, 4, 256);
  } else if (skinId === 'peely') {
    // Agent Peely: Ripe yellow banana peel upper canvas + sleek black tuxedo suit & white dress shirt
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#EAB308';
    for (let x = 24; x < 256; x += 64) {
      ctx.fillRect(x, 0, 4, 256);
    }
    // Tailored black tuxedo jacket over lower torso (u=0.5 front at x=128)
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 128, 256, 128);
    // Crisp white dress shirt V-front
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(96, 128);
    ctx.lineTo(160, 128);
    ctx.lineTo(128, 224);
    ctx.closePath();
    ctx.fill();
    // Black satin lapels
    ctx.strokeStyle = '#030712';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(92, 128);
    ctx.lineTo(128, 228);
    ctx.lineTo(164, 128);
    ctx.stroke();
    // Bow tie & buttons
    ctx.fillStyle = '#09090B';
    ctx.beginPath();
    ctx.moveTo(114, 138);
    ctx.lineTo(128, 146);
    ctx.lineTo(114, 154);
    ctx.closePath();
    ctx.moveTo(142, 138);
    ctx.lineTo(128, 146);
    ctx.lineTo(142, 154);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(166, 156, 18, 5); // gold pocket square stripe
    ctx.fillStyle = '#111827';
    for (const by of [172, 190, 208]) {
      ctx.beginPath();
      ctx.arc(128, by, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle ripened banana spots on upper yellow head area
    ctx.fillStyle = 'rgba(113, 63, 18, 0.32)';
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.arc((i * 53) % 236 + 10, (i * 29) % 108 + 10, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skinId === 'blue_squire' || skinId === 'black_knight') {
    // Medieval knight chainmail grid + chest crest band
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 16) {
      for (let x = 0; x < 256; x += 16) {
        ctx.strokeRect(x + (y % 32 === 0 ? 0 : 8), y, 14, 14);
      }
    }
    ctx.fillStyle = accent;
    ctx.fillRect(118, 0, 20, 256);
    ctx.fillRect(0, 118, 256, 18);
  } else if (skinId === 'omega') {
    // Sleek carbon plating + blazing orange reactor ribs
    ctx.fillStyle = secondary;
    ctx.fillRect(0, 64, 256, 128);
    ctx.fillStyle = accent;
    for (let y = 78; y < 180; y += 26) {
      ctx.fillRect(40, y, 64, 8);
      ctx.fillRect(152, y, 64, 8);
    }
  } else if (skinId === 'galaxy') {
    // Deep nebula starfield with glowing cyan-violet streaks
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#0F172A');
    g.addColorStop(0.5, '#4C1D95');
    g.addColorStop(1, '#0284C7');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#7DD3FC' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc((i * 53) % 248 + 4, (i * 97) % 248 + 4, i % 5 === 0 ? 2.8 : 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Raven feathered dark coat
    ctx.fillStyle = secondary;
    ctx.fillRect(0, 96, 256, 160);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 92, 256, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createArmTattooTexture(skinTone: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = skinTone;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle bicep & deltoid muscle shading
  const shade = ctx.createLinearGradient(0, 0, 0, 256);
  shade.addColorStop(0, 'rgba(255,255,255,0.08)');
  shade.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 256, 256);

  // Classic Recruit skull & crossed rifles shoulder tattoo on outer bicep
  const cx = 128;
  const cy = 96;
  ctx.save();
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.72)';
  ctx.fillStyle = 'rgba(30, 41, 59, 0.68)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  // Crossed rifles behind skull
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy - 26);
  ctx.lineTo(cx + 42, cy + 32);
  ctx.moveTo(cx + 42, cy - 26);
  ctx.lineTo(cx - 42, cy + 32);
  ctx.stroke();

  // Skull dome & jaw
  ctx.beginPath();
  ctx.arc(cx, cy - 4, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - 14, cy + 12, 28, 16);

  // Skull eye sockets & teeth
  ctx.fillStyle = skinTone;
  ctx.beginPath();
  ctx.arc(cx - 9, cy - 4, 6.2, 0, Math.PI * 2);
  ctx.arc(cx + 9, cy - 4, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - 8, cy + 19, 4, 7);
  ctx.fillRect(cx - 1, cy + 19, 4, 7);
  ctx.fillRect(cx + 6, cy + 19, 4, 7);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function getLobbyPedestalTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedLobbyPedestalTex) return cachedLobbyPedestalTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(256, 256, 24, 256, 256, 256);
  grad.addColorStop(0, '#38BDF8');
  grad.addColorStop(0.35, '#1D4ED8');
  grad.addColorStop(0.75, '#0F2B7A');
  grad.addColorStop(1, '#08153B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.52)';
  ctx.lineWidth = 3;
  for (const r of [72, 132, 192, 238]) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * 65, 256 + Math.sin(a) * 65);
    ctx.lineTo(256 + Math.cos(a) * 245, 256 + Math.sin(a) * 245);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  cachedLobbyPedestalTex = tex;
  return tex;
}

export function getAsphaltRoadTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedRoadTex) return cachedRoadTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(0, 0, 14, 512);
  ctx.fillRect(242, 0, 14, 512);
  ctx.fillStyle = '#FACC15';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(123, y, 10, 36);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.anisotropy = maxAniso;
  cachedRoadTex = tex;
  return tex;
}

export function getClockFaceTexture(): THREE.CanvasTexture {
  if (cachedClockTex) return cachedClockTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FEF9C3';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 110, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    ctx.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102);
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128, 56);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(182, 148);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedClockTex = tex;
  return tex;
}

export function getCobblestoneTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedCobbleTex) return cachedCobbleTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#B89E68';
  ctx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 12; col++) {
      const jitterX = ((row * 17 + col * 31) % 13) - 6;
      const jitterY = ((row * 29 + col * 11) % 11) - 5;
      const x = col * 44 + (row % 2) * 20 + jitterX;
      const y = row * 44 + jitterY;
      const w = 32 + ((row + col) % 7);
      const h = 28 + ((row * 3 + col) % 7);
      const shade = 128 + ((row * 19 + col * 37) % 44);
      ctx.fillStyle = `rgb(${shade + 12}, ${shade + 4}, ${shade - 10})`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x + 4, y + 3, w - 8, 4);
      ctx.strokeStyle = 'rgba(40,32,20,0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 6);
  tex.anisotropy = maxAniso;
  cachedCobbleTex = tex;
  return tex;
}

export function getCitadelStoneTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedCitadelStoneTex) return cachedCitadelStoneTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 10; row++) {
    const y = row * 52;
    const off = (row % 2) * 44;
    for (let x = -48; x < 540; x += 92) {
      const tone = 136 + ((row * 13 + Math.floor(x / 30) * 19) % 34);
      ctx.fillStyle = `rgb(${tone}, ${tone + 4}, ${tone + 10})`;
      ctx.fillRect(x + off + 3, y + 3, 86, 46);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x + off + 3, y + 3, 86, 5);
      ctx.fillStyle = 'rgba(15,23,42,0.22)';
      ctx.fillRect(x + off + 3, y + 44, 86, 5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAniso;
  cachedCitadelStoneTex = tex;
  return tex;
}

import * as THREE from 'three';
import { AvatarConfig } from '../types/avatar';

export interface AvatarMaterialSet {
  skin: THREE.Material;
  faceSkin: THREE.Material;
  hair: THREE.Material;
  hairInner: THREE.Material;
  outfitPrimary: THREE.Material;
  outfitSecondary: THREE.Material;
  outfitMetal: THREE.Material;
  accentGlow: THREE.Material;
  visorGlass: THREE.Material;
  sclera: THREE.Material;
  iris: THREE.Material;
  eyelash: THREE.Material;
  mouthInner: THREE.Material;
  shoeSole: THREE.Material;
  dispose: () => void;
}

function createToonGradientMap(): THREE.DataTexture {
  const colors = new Uint8Array([92, 168, 232, 255]);
  const tex = new THREE.DataTexture(colors, 4, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createIrisTexture(eyeHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const baseColor = new THREE.Color(eyeHex);
  const darkColor = baseColor.clone().multiplyScalar(0.28);
  const brightColor = baseColor.clone().lerp(new THREE.Color('#ffffff'), 0.45);

  ctx.fillStyle = `#${darkColor.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const radius = size * 0.46;

  // Radial iris gradient
  const grad = ctx.createRadialGradient(cx, cy * 1.08, radius * 0.2, cx, cy, radius);
  grad.addColorStop(0, `#${darkColor.getHexString()}`);
  grad.addColorStop(0.35, `#${baseColor.getHexString()}`);
  grad.addColorStop(0.72, `#${brightColor.getHexString()}`);
  grad.addColorStop(0.95, `#${darkColor.getHexString()}`);
  grad.addColorStop(1, '#090b10');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // Subtle iris striations
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 42; i++) {
    const angle = (i / 42) * Math.PI * 2;
    ctx.rotate(angle);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(radius * 0.34, 0);
    ctx.lineTo(radius * 0.88, 0);
    ctx.stroke();
    ctx.rotate(-angle);
  }
  ctx.restore();

  // Pupil
  ctx.fillStyle = '#07090e';
  ctx.beginPath();
  ctx.ellipse(cx, cy, radius * 0.3, radius * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Primary anime studio catchlight + secondary rim sparkle
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.beginPath();
  ctx.ellipse(cx - radius * 0.28, cy - radius * 0.28, radius * 0.16, radius * 0.13, -0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(cx + radius * 0.25, cy + radius * 0.26, radius * 0.07, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

function createHairGradientTexture(
  rootHex: string,
  tipHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, rootHex);
  grad.addColorStop(0.55, rootHex);
  grad.addColorStop(0.88, tipHex);
  grad.addColorStop(1, tipHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  // Subtle vertical strand sheen lines
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 2;
  for (let x = 4; x < 128; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTechFabricTexture(
  baseHex: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Fine woven micro-grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Subtle seam accent line
  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, size - 20, size - 20);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createFaceBlushTexture(skinHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle cheek warmth around front face UV region
  const drawCheek = (cx: number, cy: number) => {
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 28);
    grad.addColorStop(0, 'rgba(244, 114, 128, 0.24)');
    grad.addColorStop(1, 'rgba(244, 114, 128, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.fill();
  };

  drawCheek(size * 0.36, size * 0.58);
  drawCheek(size * 0.64, size * 0.58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createAvatarMaterialSet(
  config: AvatarConfig,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): AvatarMaterialSet {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const irisTex = createIrisTexture(config.eyeColor, maxAnisotropy);
  const hairTex = createHairGradientTexture(config.hairColor, config.hairTipColor, maxAnisotropy);
  const fabricTex = createTechFabricTexture(config.outfitPrimary, config.accentColor, maxAnisotropy);
  const faceTex = createFaceBlushTexture(config.skinColor, maxAnisotropy);
  const toonRamp = createToonGradientMap();

  textures.push(irisTex, hairTex, fabricTex, faceTex, toonRamp);

  const isToon = config.shaderMode === 'cel-toon';
  const isIridescent = config.shaderMode === 'iridescent';

  const makeSurface = (opts: {
    color?: string;
    map?: THREE.Texture;
    roughness: number;
    metalness: number;
    clearcoat?: number;
    iridescence?: number;
    sheen?: number;
  }): THREE.Material => {
    let mat: THREE.Material;
    if (isToon) {
      mat = new THREE.MeshToonMaterial({
        color: opts.map ? 0xffffff : opts.color,
        map: opts.map ?? null,
        gradientMap: toonRamp,
      });
    } else if (isIridescent || opts.clearcoat || opts.sheen) {
      mat = new THREE.MeshPhysicalMaterial({
        color: opts.map ? 0xffffff : opts.color,
        map: opts.map ?? null,
        roughness: opts.roughness,
        metalness: opts.metalness,
        clearcoat: isIridescent ? Math.max(opts.clearcoat ?? 0, 0.75) : opts.clearcoat ?? 0,
        clearcoatRoughness: 0.16,
        iridescence: isIridescent ? Math.max(opts.iridescence ?? 0, 0.85) : opts.iridescence ?? 0,
        iridescenceIOR: 1.4,
        sheen: opts.sheen ?? 0,
        sheenRoughness: 0.55,
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        color: opts.map ? 0xffffff : opts.color,
        map: opts.map ?? null,
        roughness: opts.roughness,
        metalness: opts.metalness,
      });
    }
    materials.push(mat);
    return mat;
  };

  const skin = makeSurface({
    color: config.skinColor,
    roughness: 0.62,
    metalness: 0.02,
    sheen: 0.25,
  });

  const faceSkin = makeSurface({
    map: faceTex,
    roughness: 0.58,
    metalness: 0.02,
    sheen: 0.2,
  });

  const hair = makeSurface({
    map: hairTex,
    roughness: 0.36,
    metalness: 0.12,
    clearcoat: 0.35,
  });

  const hairInner = makeSurface({
    color: config.hairTipColor,
    roughness: 0.42,
    metalness: 0.08,
  });

  const outfitPrimary = makeSurface({
    map: fabricTex,
    roughness: 0.78,
    metalness: 0.08,
    sheen: 0.45,
  });

  const outfitSecondary = makeSurface({
    color: config.outfitSecondary,
    roughness: 0.48,
    metalness: 0.22,
  });

  const outfitMetal = new THREE.MeshPhysicalMaterial({
    color: '#cbd5e1',
    roughness: 0.22,
    metalness: 0.92,
    anisotropy: 0.75,
    clearcoat: 0.3,
  });
  materials.push(outfitMetal);

  const accentGlow = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    emissive: new THREE.Color(config.accentColor),
    emissiveIntensity: 1.35,
    roughness: 0.25,
    metalness: 0.2,
  });
  materials.push(accentGlow);

  const visorGlass = new THREE.MeshPhysicalMaterial({
    color: config.accentColor,
    roughness: 0.08,
    metalness: 0.1,
    transmission: isSoftwareGl ? 0 : 0.72,
    transparent: true,
    opacity: isSoftwareGl ? 0.42 : 0.88,
    ior: 1.52,
    thickness: 0.4,
    clearcoat: 1.0,
    depthWrite: false,
  });
  materials.push(visorGlass);

  const sclera = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.22,
    metalness: 0.0,
  });
  materials.push(sclera);

  const iris = new THREE.MeshStandardMaterial({
    map: irisTex,
    roughness: 0.18,
    metalness: 0.05,
    emissive: new THREE.Color(config.eyeColor),
    emissiveIntensity: 0.22,
  });
  materials.push(iris);

  const eyelash = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.55,
    metalness: 0.05,
  });
  materials.push(eyelash);

  const mouthInner = new THREE.MeshStandardMaterial({
    color: '#9f364b',
    roughness: 0.45,
    metalness: 0.0,
  });
  materials.push(mouthInner);

  const shoeSole = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.88,
    metalness: 0.05,
  });
  materials.push(shoeSole);

  return {
    skin,
    faceSkin,
    hair,
    hairInner,
    outfitPrimary,
    outfitSecondary,
    outfitMetal,
    accentGlow,
    visorGlass,
    sclera,
    iris,
    eyelash,
    mouthInner,
    shoeSole,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

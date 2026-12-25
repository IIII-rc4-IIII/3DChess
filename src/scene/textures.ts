import * as THREE from 'three';

export interface WoodMaterialSet {
  lightSquare: THREE.MeshStandardMaterial;
  darkSquare: THREE.MeshStandardMaterial;
  frameWood: THREE.MeshStandardMaterial;
  brassInlay: THREE.MeshStandardMaterial;
  whitePiece: THREE.MeshStandardMaterial;
  blackPiece: THREE.MeshStandardMaterial;
  feltPad: THREE.MeshStandardMaterial;
  tabletop: THREE.MeshStandardMaterial;
}

interface WoodPalette {
  base: [number, number, number];
  grainDark: [number, number, number];
  grainLight: [number, number, number];
  contrast: number;
  ringScale: number;
  seed: number;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

/**
 * Generates a tileable procedural wood grain CanvasTexture with subtle organic variation.
 */
function createWoodTexture(palette: WoodPalette, size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const { base, grainDark, grainLight, contrast, ringScale, seed } = palette;

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;

      // Multi-octave wavy wood rings along the X axis
      const warp =
        Math.sin(nx * Math.PI * 2 + seed) * 0.14 +
        Math.sin(nx * Math.PI * 4 - ny * Math.PI * 2 + seed * 1.7) * 0.05 +
        Math.cos(ny * Math.PI * 6 + seed * 0.5) * 0.02;

      const wave = Math.sin((ny * ringScale + warp) * Math.PI * 2);
      const sharpRing = Math.pow((wave + 1) * 0.5, 1.8);

      // Fine fibrous streaks along X
      const fiber =
        Math.sin((ny * 85 + Math.sin(nx * Math.PI * 6 + seed) * 1.8) * Math.PI) * 0.5 + 0.5;
      const micro =
        Math.sin((nx * 23 + ny * 117 + seed) * Math.PI) * 0.5 + 0.5;

      const mix = Math.max(
        0,
        Math.min(1, sharpRing * 0.65 + fiber * 0.25 + micro * 0.1),
      );
      const t = (mix - 0.5) * contrast;

      const r =
        t >= 0
          ? base[0] + (grainLight[0] - base[0]) * t
          : base[0] + (grainDark[0] - base[0]) * -t;
      const g =
        t >= 0
          ? base[1] + (grainLight[1] - base[1]) * t
          : base[1] + (grainDark[1] - base[1]) * -t;
      const b =
        t >= 0
          ? base[2] + (grainLight[2] - base[2]) * t
          : base[2] + (grainDark[2] - base[2]) * -t;

      const idx = (y * size + x) * 4;
      data[idx] = clampByte(r);
      data[idx + 1] = clampByte(g);
      data[idx + 2] = clampByte(b);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Generates crisp serif coordinate labels (a-h or 1-8) horizontally or vertically for the wooden rim.
 */
export function createCoordinateStripTexture(
  labels: readonly string[],
  orientation: 'horizontal' | 'vertical' = 'horizontal',
): THREE.CanvasTexture {
  const isHorizontal = orientation === 'horizontal';
  const width = isHorizontal ? 1024 : 96;
  const height = isHorizontal ? 96 : 1024;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(232, 205, 152, 0.88)';
  ctx.font = '600 44px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (isHorizontal) {
    const cellWidth = width / labels.length;
    labels.forEach((label, idx) => {
      const cx = cellWidth * (idx + 0.5);
      ctx.fillText(label, cx, height * 0.52);
    });
  } else {
    const cellHeight = height / labels.length;
    labels.forEach((label, idx) => {
      const cy = cellHeight * (idx + 0.5);
      ctx.fillText(label, width * 0.5, cy);
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Generates a subtle radial-vignetted classic parlor table surface texture.
 */
function createTabletopTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.08,
    size * 0.5,
    size * 0.5,
    size * 0.5,
  );
  grad.addColorStop(0, '#2a1f18');
  grad.addColorStop(0.55, '#1d1511');
  grad.addColorStop(1, '#120d0a');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createClassicWoodMaterials(): WoodMaterialSet {
  const mapleBoardTex = createWoodTexture({
    base: [228, 198, 152],
    grainDark: [188, 148, 98],
    grainLight: [246, 224, 184],
    contrast: 0.95,
    ringScale: 6.5,
    seed: 1.2,
  });

  const walnutBoardTex = createWoodTexture({
    base: [118, 72, 43],
    grainDark: [72, 41, 22],
    grainLight: [152, 98, 60],
    contrast: 1.05,
    ringScale: 7.5,
    seed: 4.1,
  });

  const frameWoodTex = createWoodTexture({
    base: [74, 41, 24],
    grainDark: [42, 22, 12],
    grainLight: [108, 62, 36],
    contrast: 1.0,
    ringScale: 5.0,
    seed: 7.4,
  });

  const boxwoodPieceTex = createWoodTexture({
    base: [242, 224, 188],
    grainDark: [212, 184, 138],
    grainLight: [252, 242, 218],
    contrast: 0.72,
    ringScale: 9.0,
    seed: 2.6,
  });

  const rosewoodPieceTex = createWoodTexture({
    base: [64, 38, 25],
    grainDark: [36, 20, 12],
    grainLight: [106, 66, 44],
    contrast: 0.9,
    ringScale: 10.0,
    seed: 9.3,
  });

  return {
    lightSquare: new THREE.MeshStandardMaterial({
      map: mapleBoardTex,
      roughness: 0.44,
      metalness: 0.04,
    }),
    darkSquare: new THREE.MeshStandardMaterial({
      map: walnutBoardTex,
      roughness: 0.42,
      metalness: 0.05,
    }),
    frameWood: new THREE.MeshStandardMaterial({
      map: frameWoodTex,
      roughness: 0.36,
      metalness: 0.06,
    }),
    brassInlay: new THREE.MeshStandardMaterial({
      color: 0xc9a356,
      roughness: 0.32,
      metalness: 0.78,
    }),
    whitePiece: new THREE.MeshStandardMaterial({
      map: boxwoodPieceTex,
      roughness: 0.28,
      metalness: 0.04,
    }),
    blackPiece: new THREE.MeshStandardMaterial({
      map: rosewoodPieceTex,
      roughness: 0.26,
      metalness: 0.08,
    }),
    feltPad: new THREE.MeshStandardMaterial({
      color: 0x1d4a2f,
      roughness: 0.95,
      metalness: 0.0,
    }),
    tabletop: new THREE.MeshStandardMaterial({
      map: createTabletopTexture(),
      roughness: 0.85,
      metalness: 0.02,
    }),
  };
}

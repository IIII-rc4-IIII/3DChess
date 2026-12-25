import * as THREE from 'three';
import type { PieceColor, PieceType } from '../game/chessEngine';
import type { WoodMaterialSet } from './textures';

const LATHE_SEGMENTS = 30;

function makeLathe(points: Array<[number, number]>, segments = LATHE_SEGMENTS): THREE.LatheGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  const geom = new THREE.LatheGeometry(vecs, segments);
  geom.computeVertexNormals();
  return geom;
}

interface PieceGeometryCache {
  feltBase: Record<PieceType, THREE.CylinderGeometry>;
  pawn: THREE.BufferGeometry;
  rookBody: THREE.BufferGeometry;
  rookMerlon: THREE.BufferGeometry;
  knightPedestal: THREE.BufferGeometry;
  knightHead: THREE.BufferGeometry;
  knightMane: THREE.BufferGeometry;
  bishopBody: THREE.BufferGeometry;
  bishopFinial: THREE.BufferGeometry;
  bishopNotch: THREE.BufferGeometry;
  queenBody: THREE.BufferGeometry;
  queenPearl: THREE.BufferGeometry;
  queenFinial: THREE.BufferGeometry;
  kingBody: THREE.BufferGeometry;
  kingCrossV: THREE.BufferGeometry;
  kingCrossH: THREE.BufferGeometry;
}

let cache: PieceGeometryCache | null = null;

function buildKnightHeadGeometry(): THREE.ExtrudeGeometry {
  // Classic sculpted Staunton horse-head profile in XY plane (facing +X before rotation)
  const shape = new THREE.Shape();
  shape.moveTo(-0.18, 0.0);
  // Broad chest curving up to throat & jaw
  shape.bezierCurveTo(0.14, 0.0, 0.19, 0.09, 0.14, 0.21);
  // Under-jaw tuck
  shape.quadraticCurveTo(0.12, 0.29, 0.22, 0.30);
  // Muzzle tip & nose
  shape.bezierCurveTo(0.31, 0.29, 0.33, 0.37, 0.27, 0.43);
  // Bridge of snout up to forehead
  shape.bezierCurveTo(0.20, 0.49, 0.15, 0.56, 0.11, 0.62);
  // Forward pointed ear
  shape.lineTo(0.08, 0.72);
  shape.lineTo(0.01, 0.65);
  // Back ear & poll crest
  shape.lineTo(-0.04, 0.71);
  shape.quadraticCurveTo(-0.12, 0.65, -0.17, 0.56);
  // Sweeping arched mane curving down to base
  shape.bezierCurveTo(-0.26, 0.43, -0.27, 0.18, -0.18, 0.0);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.038,
    bevelSegments: 4,
    curveSegments: 16,
  });
  // Center extrusion thickness along Z
  geom.translate(0, 0, -0.08);
  geom.computeVertexNormals();
  return geom;
}

function buildKnightManeGeometry(): THREE.ExtrudeGeometry {
  const mane = new THREE.Shape();
  mane.moveTo(-0.17, 0.04);
  mane.bezierCurveTo(-0.27, 0.20, -0.27, 0.44, -0.17, 0.57);
  mane.lineTo(-0.12, 0.53);
  mane.bezierCurveTo(-0.20, 0.41, -0.20, 0.21, -0.12, 0.04);
  mane.closePath();

  const geom = new THREE.ExtrudeGeometry(mane, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geom.translate(0, 0, -0.03);
  geom.computeVertexNormals();
  return geom;
}

function getGeometryCache(): PieceGeometryCache {
  if (cache) return cache;

  // Pawn (height ~0.68)
  const pawn = makeLathe([
    [0.0, 0.02],
    [0.27, 0.02],
    [0.28, 0.06],
    [0.25, 0.11],
    [0.21, 0.15],
    [0.16, 0.20],
    [0.115, 0.34],
    [0.095, 0.42],
    [0.145, 0.44],
    [0.145, 0.47],
    [0.09, 0.49],
    [0.125, 0.54],
    [0.145, 0.60],
    [0.132, 0.66],
    [0.09, 0.71],
    [0.035, 0.735],
    [0.0, 0.74],
  ]);

  // Rook (height ~0.84 with crenellations)
  const rookBody = makeLathe([
    [0.0, 0.02],
    [0.31, 0.02],
    [0.32, 0.07],
    [0.28, 0.12],
    [0.23, 0.17],
    [0.19, 0.22],
    [0.155, 0.46],
    [0.15, 0.56],
    [0.20, 0.60],
    [0.235, 0.64],
    [0.235, 0.73],
    [0.17, 0.73],
    [0.16, 0.68],
    [0.0, 0.68],
  ]);
  const rookMerlon = new THREE.BoxGeometry(0.115, 0.11, 0.085);

  // Knight (height ~0.95)
  const knightPedestal = makeLathe([
    [0.0, 0.02],
    [0.31, 0.02],
    [0.32, 0.07],
    [0.28, 0.12],
    [0.24, 0.17],
    [0.21, 0.22],
    [0.22, 0.25],
    [0.18, 0.27],
    [0.0, 0.27],
  ]);
  const knightHead = buildKnightHeadGeometry();
  const knightMane = buildKnightManeGeometry();

  // Bishop (height ~1.06)
  const bishopBody = makeLathe([
    [0.0, 0.02],
    [0.31, 0.02],
    [0.32, 0.07],
    [0.28, 0.13],
    [0.22, 0.18],
    [0.165, 0.24],
    [0.125, 0.48],
    [0.11, 0.59],
    [0.175, 0.62],
    [0.175, 0.65],
    [0.115, 0.68],
    [0.17, 0.76],
    [0.185, 0.84],
    [0.155, 0.92],
    [0.095, 0.99],
    [0.035, 1.02],
    [0.0, 1.03],
  ]);
  const bishopFinial = new THREE.SphereGeometry(0.052, 16, 12);
  const bishopNotch = new THREE.BoxGeometry(0.16, 0.032, 0.22);

  // Queen (height ~1.22)
  const queenBody = makeLathe([
    [0.0, 0.02],
    [0.34, 0.02],
    [0.35, 0.08],
    [0.31, 0.14],
    [0.24, 0.20],
    [0.185, 0.27],
    [0.135, 0.56],
    [0.12, 0.72],
    [0.20, 0.76],
    [0.20, 0.80],
    [0.135, 0.83],
    [0.17, 0.90],
    [0.225, 1.02],
    [0.21, 1.05],
    [0.165, 1.04],
    [0.15, 1.09],
    [0.095, 1.13],
    [0.0, 1.14],
  ]);
  const queenPearl = new THREE.SphereGeometry(0.032, 10, 8);
  const queenFinial = new THREE.SphereGeometry(0.062, 16, 12);

  // King (height ~1.36)
  const kingBody = makeLathe([
    [0.0, 0.02],
    [0.36, 0.02],
    [0.37, 0.08],
    [0.33, 0.15],
    [0.25, 0.22],
    [0.195, 0.30],
    [0.145, 0.62],
    [0.13, 0.79],
    [0.22, 0.83],
    [0.22, 0.87],
    [0.145, 0.91],
    [0.19, 1.00],
    [0.235, 1.11],
    [0.21, 1.16],
    [0.14, 1.19],
    [0.06, 1.20],
    [0.0, 1.20],
  ]);
  const kingCrossV = new THREE.BoxGeometry(0.068, 0.23, 0.068);
  const kingCrossH = new THREE.BoxGeometry(0.185, 0.062, 0.068);

  const feltBase: Record<PieceType, THREE.CylinderGeometry> = {
    p: new THREE.CylinderGeometry(0.265, 0.268, 0.022, 24),
    r: new THREE.CylinderGeometry(0.305, 0.308, 0.022, 24),
    n: new THREE.CylinderGeometry(0.305, 0.308, 0.022, 24),
    b: new THREE.CylinderGeometry(0.305, 0.308, 0.022, 24),
    q: new THREE.CylinderGeometry(0.335, 0.338, 0.022, 24),
    k: new THREE.CylinderGeometry(0.355, 0.358, 0.022, 24),
  };

  cache = {
    feltBase,
    pawn,
    rookBody,
    rookMerlon,
    knightPedestal,
    knightHead,
    knightMane,
    bishopBody,
    bishopFinial,
    bishopNotch,
    queenBody,
    queenPearl,
    queenFinial,
    kingBody,
    kingCrossV,
    kingCrossH,
  };

  return cache;
}

function addShadowMesh(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Creates a complete classic Staunton 3D chess piece Group resting cleanly at y = 0.
 */
export function createStauntonPiece(
  type: PieceType,
  color: PieceColor,
  materials: WoodMaterialSet,
): THREE.Group {
  const geom = getGeometryCache();
  const pieceMat = color === 'w' ? materials.whitePiece : materials.blackPiece;
  const group = new THREE.Group();
  group.userData = { isPieceRoot: true, pieceType: type, pieceColor: color };

  // Subtle green felt base pad
  const felt = new THREE.Mesh(geom.feltBase[type], materials.feltPad);
  felt.position.y = 0.011;
  felt.receiveShadow = true;
  group.add(felt);

  switch (type) {
    case 'p': {
      addShadowMesh(group, geom.pawn, pieceMat);
      break;
    }

    case 'r': {
      addShadowMesh(group, geom.rookBody, pieceMat);
      const merlonCount = 6;
      const radius = 0.192;
      for (let i = 0; i < merlonCount; i++) {
        const angle = (i / merlonCount) * Math.PI * 2;
        const merlon = addShadowMesh(group, geom.rookMerlon, pieceMat);
        merlon.position.set(Math.cos(angle) * radius, 0.775, Math.sin(angle) * radius);
        merlon.rotation.y = -angle + Math.PI / 2;
      }
      break;
    }

    case 'n': {
      addShadowMesh(group, geom.knightPedestal, pieceMat);
      const headGroup = new THREE.Group();
      headGroup.position.y = 0.245;
      // Rotate so White faces -Z (toward Black) and Black faces +Z (toward White)
      headGroup.rotation.y = color === 'w' ? Math.PI / 2 : -Math.PI / 2;
      addShadowMesh(headGroup, geom.knightHead, pieceMat);
      addShadowMesh(headGroup, geom.knightMane, pieceMat);
      group.add(headGroup);
      break;
    }

    case 'b': {
      addShadowMesh(group, geom.bishopBody, pieceMat);
      const finial = addShadowMesh(group, geom.bishopFinial, pieceMat);
      finial.position.y = 1.06;

      // Subtle classic dark mitre cleft accent
      const notchMat = color === 'w' ? materials.frameWood : materials.brassInlay;
      const notch = new THREE.Mesh(geom.bishopNotch, notchMat);
      notch.position.set(0.085, 0.89, 0);
      notch.rotation.z = -0.62;
      group.add(notch);
      break;
    }

    case 'q': {
      addShadowMesh(group, geom.queenBody, pieceMat);
      const pearlCount = 8;
      const crownRadius = 0.215;
      for (let i = 0; i < pearlCount; i++) {
        const angle = (i / pearlCount) * Math.PI * 2;
        const pearl = addShadowMesh(group, geom.queenPearl, pieceMat);
        pearl.position.set(Math.cos(angle) * crownRadius, 1.055, Math.sin(angle) * crownRadius);
      }
      const finial = addShadowMesh(group, geom.queenFinial, pieceMat);
      finial.position.y = 1.185;
      break;
    }

    case 'k': {
      addShadowMesh(group, geom.kingBody, pieceMat);
      const crossV = addShadowMesh(group, geom.kingCrossV, pieceMat);
      crossV.position.y = 1.295;
      const crossH = addShadowMesh(group, geom.kingCrossH, pieceMat);
      crossH.position.y = 1.325;
      break;
    }
  }

  return group;
}

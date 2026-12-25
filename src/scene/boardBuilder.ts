import * as THREE from 'three';
import type { Square } from 'chess.js';
import {
  BOARD_SIZE,
  FILES,
  RANKS,
  SQUARE_SIZE,
  getAllSquares,
  isLightSquare,
  squareToCoords,
  squareToWorld,
} from '../game/coords';
import { createCoordinateStripTexture, type WoodMaterialSet } from './textures';

export interface BuiltBoard {
  group: THREE.Group;
  tileMeshes: THREE.Mesh[];
  tileMap: Map<Square, THREE.Mesh>;
}

/**
 * Builds the classic 8x8 maple & walnut chess board with beveled mahogany frame,
 * satin brass inlay, 4-sided coordinates, and tabletop surface.
 */
export function buildChessBoard(materials: WoodMaterialSet): BuiltBoard {
  const group = new THREE.Group();
  const tileMeshes: THREE.Mesh[] = [];
  const tileMap = new Map<Square, THREE.Mesh>();

  const tileHeight = 0.14;
  const baseTileGeom = new THREE.BoxGeometry(SQUARE_SIZE, tileHeight, SQUARE_SIZE);

  // Build 64 individual tiles so each tile is directly raycastable and has subtle grain offsets
  for (const square of getAllSquares()) {
    const { x, z } = squareToWorld(square);
    const { file, rank } = squareToCoords(square);
    const light = isLightSquare(square);

    const tileGeom = baseTileGeom.clone();
    const uv = tileGeom.attributes.uv;
    const uOffset = ((file * 0.23 + rank * 0.17) % 1);
    const vOffset = ((rank * 0.29 + file * 0.11) % 1);
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * 0.42 + uOffset, uv.getY(i) * 0.42 + vOffset);
    }

    const tile = new THREE.Mesh(
      tileGeom,
      light ? materials.lightSquare : materials.darkSquare,
    );
    tile.position.set(x, -tileHeight / 2, z);
    tile.receiveShadow = true;
    tile.userData = { isBoardTile: true, square };

    group.add(tile);
    tileMeshes.push(tile);
    tileMap.set(square, tile);
  }
  baseTileGeom.dispose();

  // Thin satin brass inlay border right around the 8x8 playing grid
  const inlayOuter = BOARD_SIZE + 0.12;
  const inlayBarThickness = 0.06;
  const inlayHeight = 0.148;
  const inlayY = -inlayHeight / 2 + 0.004;

  const hInlayGeom = new THREE.BoxGeometry(inlayOuter, inlayHeight, inlayBarThickness);
  const vInlayGeom = new THREE.BoxGeometry(inlayBarThickness, inlayHeight, BOARD_SIZE);

  for (const sign of [-1, 1]) {
    const barZ = new THREE.Mesh(hInlayGeom, materials.brassInlay);
    barZ.position.set(0, inlayY, sign * (BOARD_SIZE / 2 + inlayBarThickness / 2));
    barZ.receiveShadow = true;
    group.add(barZ);

    const barX = new THREE.Mesh(vInlayGeom, materials.brassInlay);
    barX.position.set(sign * (BOARD_SIZE / 2 + inlayBarThickness / 2), inlayY, 0);
    barX.receiveShadow = true;
    group.add(barX);
  }

  // Solid mahogany wooden outer frame (4 miter-style border rails + recessed plinth)
  const rimWidth = 0.56;
  const frameOuter = inlayOuter + rimWidth * 2;
  const frameHeight = 0.24;
  const frameY = -frameHeight / 2 - 0.008;

  const hRimGeom = new THREE.BoxGeometry(frameOuter, frameHeight, rimWidth);
  const vRimGeom = new THREE.BoxGeometry(rimWidth, frameHeight, inlayOuter);

  for (const sign of [-1, 1]) {
    const rimZ = new THREE.Mesh(hRimGeom, materials.frameWood);
    rimZ.position.set(0, frameY, sign * (inlayOuter / 2 + rimWidth / 2));
    rimZ.castShadow = true;
    rimZ.receiveShadow = true;
    group.add(rimZ);

    const rimX = new THREE.Mesh(vRimGeom, materials.frameWood);
    rimX.position.set(sign * (inlayOuter / 2 + rimWidth / 2), frameY, 0);
    rimX.castShadow = true;
    rimX.receiveShadow = true;
    group.add(rimX);
  }

  // Lower beveled plinth skirt beneath the frame for classic heirloom silhouette
  const plinthGeom = new THREE.BoxGeometry(frameOuter + 0.22, 0.11, frameOuter + 0.22);
  const plinth = new THREE.Mesh(plinthGeom, materials.frameWood);
  plinth.position.set(0, -0.255, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Subtle brass corner accent pins on the outer frame
  const cornerPinGeom = new THREE.CylinderGeometry(0.04, 0.04, 0.015, 16);
  const cornerDist = inlayOuter / 2 + rimWidth * 0.5;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pin = new THREE.Mesh(cornerPinGeom, materials.brassInlay);
      pin.position.set(sx * cornerDist, -0.004, sz * cornerDist);
      group.add(pin);
    }
  }

  // Crisp 4-sided board coordinate labels flush on the mahogany rim
  const hStripGeom = new THREE.PlaneGeometry(BOARD_SIZE, 0.36);
  const vStripGeom = new THREE.PlaneGeometry(0.36, BOARD_SIZE);
  const stripY = -0.004;
  const stripOffset = inlayOuter / 2 + rimWidth * 0.52;

  // South rim (White's perspective: a -> h from -X to +X, upright facing White)
  const southFilesMat = new THREE.MeshBasicMaterial({
    map: createCoordinateStripTexture(FILES, 'horizontal'),
    transparent: true,
    depthWrite: false,
  });
  const southFiles = new THREE.Mesh(hStripGeom, southFilesMat);
  southFiles.rotation.x = -Math.PI / 2;
  southFiles.position.set(0, stripY, stripOffset);
  group.add(southFiles);

  // North rim (Black's perspective: h -> a from +X to -X, upright facing Black)
  const northFilesMat = new THREE.MeshBasicMaterial({
    map: createCoordinateStripTexture([...FILES].reverse(), 'horizontal'),
    transparent: true,
    depthWrite: false,
  });
  const northFiles = new THREE.Mesh(hStripGeom, northFilesMat);
  northFiles.rotation.x = -Math.PI / 2;
  northFiles.rotation.z = Math.PI;
  northFiles.position.set(0, stripY, -stripOffset);
  group.add(northFiles);

  // West rim (White's left: 8 at -Z down to 1 at +Z, upright facing White)
  const westRanksMat = new THREE.MeshBasicMaterial({
    map: createCoordinateStripTexture([...RANKS].reverse(), 'vertical'),
    transparent: true,
    depthWrite: false,
  });
  const westRanks = new THREE.Mesh(vStripGeom, westRanksMat);
  westRanks.rotation.x = -Math.PI / 2;
  westRanks.position.set(-stripOffset, stripY, 0);
  group.add(westRanks);

  // East rim (Black's left: 1 at +Z down to 8 at -Z, upright facing Black)
  const eastRanksMat = new THREE.MeshBasicMaterial({
    map: createCoordinateStripTexture(RANKS, 'vertical'),
    transparent: true,
    depthWrite: false,
  });
  const eastRanks = new THREE.Mesh(vStripGeom, eastRanksMat);
  eastRanks.rotation.x = -Math.PI / 2;
  eastRanks.rotation.z = Math.PI;
  eastRanks.position.set(stripOffset, stripY, 0);
  group.add(eastRanks);

  // Parlor tabletop beneath the chess board
  const tableGeom = new THREE.CircleGeometry(28, 48);
  const table = new THREE.Mesh(tableGeom, materials.tabletop);
  table.rotation.x = -Math.PI / 2;
  table.position.y = -0.315;
  table.receiveShadow = true;
  group.add(table);

  return { group, tileMeshes, tileMap };
}

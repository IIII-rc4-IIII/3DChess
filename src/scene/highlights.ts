import * as THREE from 'three';
import type { Square } from 'chess.js';
import type { LegalMoveInfo } from '../game/chessEngine';
import { squareToWorld } from '../game/coords';

/**
 * Manages 3D board square highlights:
 * - Pressed/selected piece square glow
 * - All legal moves (distinct quiet dots, capture rings, and castling double rings)
 * - Last move from/to soft highlight
 * - Pulsing crimson ring for a King in check
 */
export class BoardHighlights {
  public readonly group = new THREE.Group();

  private selectedGroup = new THREE.Group();
  private legalMovesGroup = new THREE.Group();
  private lastMoveGroup = new THREE.Group();
  private checkGroup = new THREE.Group();

  private checkRingMesh: THREE.Mesh | null = null;
  private legalPulseMeshes: THREE.Mesh[] = [];

  // Shared geometries & materials
  private squareFillGeom = new THREE.PlaneGeometry(0.96, 0.96);
  private selectedRingGeom = new THREE.RingGeometry(0.39, 0.47, 4);
  private quietDotGeom = new THREE.CircleGeometry(0.165, 28);
  private quietDotRimGeom = new THREE.RingGeometry(0.165, 0.215, 28);
  private captureRingGeom = new THREE.RingGeometry(0.35, 0.455, 36);
  private castleOuterGeom = new THREE.RingGeometry(0.31, 0.41, 36);
  private castleInnerGeom = new THREE.CircleGeometry(0.14, 24);
  private checkRingGeom = new THREE.RingGeometry(0.34, 0.47, 36);

  private selectedFillMat = new THREE.MeshBasicMaterial({
    color: 0xf4c553,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  private selectedBorderMat = new THREE.MeshBasicMaterial({
    color: 0xffd978,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });

  private quietDotMat = new THREE.MeshBasicMaterial({
    color: 0xffe49e,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });

  private quietRimMat = new THREE.MeshBasicMaterial({
    color: 0x452b12,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });

  private captureRingMat = new THREE.MeshBasicMaterial({
    color: 0xef5347,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });

  private captureFillMat = new THREE.MeshBasicMaterial({
    color: 0xef5347,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });

  private castleMat = new THREE.MeshBasicMaterial({
    color: 0x62d99b,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });

  private lastMoveMat = new THREE.MeshBasicMaterial({
    color: 0xe3b14d,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });

  private checkMat = new THREE.MeshBasicMaterial({
    color: 0xff3b30,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });

  constructor() {
    this.group.add(this.lastMoveGroup);
    this.group.add(this.checkGroup);
    this.group.add(this.selectedGroup);
    this.group.add(this.legalMovesGroup);
  }

  public setSelected(square: Square | null): void {
    this.selectedGroup.clear();
    if (!square) return;

    const { x, z } = squareToWorld(square);

    const fill = new THREE.Mesh(this.squareFillGeom, this.selectedFillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(x, 0.008, z);
    this.selectedGroup.add(fill);

    // Rotated 4-segment ring forms a crisp square border frame
    const border = new THREE.Mesh(this.selectedRingGeom, this.selectedBorderMat);
    border.rotation.x = -Math.PI / 2;
    border.rotation.z = Math.PI / 4;
    border.scale.setScalar(1.38);
    border.position.set(x, 0.011, z);
    this.selectedGroup.add(border);
  }

  public setLegalMoves(moves: LegalMoveInfo[]): void {
    this.legalMovesGroup.clear();
    this.legalPulseMeshes = [];

    for (const move of moves) {
      const { x, z } = squareToWorld(move.to);

      if (move.isCapture) {
        const fill = new THREE.Mesh(this.squareFillGeom, this.captureFillMat);
        fill.rotation.x = -Math.PI / 2;
        fill.position.set(x, 0.009, z);
        this.legalMovesGroup.add(fill);

        const ring = new THREE.Mesh(this.captureRingGeom, this.captureRingMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, 0.014, z);
        this.legalMovesGroup.add(ring);
        this.legalPulseMeshes.push(ring);
      } else if (move.isCastle) {
        const outer = new THREE.Mesh(this.castleOuterGeom, this.castleMat);
        outer.rotation.x = -Math.PI / 2;
        outer.position.set(x, 0.014, z);
        this.legalMovesGroup.add(outer);

        const inner = new THREE.Mesh(this.castleInnerGeom, this.castleMat);
        inner.rotation.x = -Math.PI / 2;
        inner.position.set(x, 0.015, z);
        this.legalMovesGroup.add(inner);
        this.legalPulseMeshes.push(outer);
      } else {
        const rim = new THREE.Mesh(this.quietDotRimGeom, this.quietRimMat);
        rim.rotation.x = -Math.PI / 2;
        rim.position.set(x, 0.012, z);
        this.legalMovesGroup.add(rim);

        const dot = new THREE.Mesh(this.quietDotGeom, this.quietDotMat);
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(x, 0.014, z);
        this.legalMovesGroup.add(dot);
        this.legalPulseMeshes.push(dot);
      }
    }
  }

  public setLastMove(lastMove: { from: Square; to: Square } | null): void {
    this.lastMoveGroup.clear();
    if (!lastMove) return;

    for (const sq of [lastMove.from, lastMove.to]) {
      const { x, z } = squareToWorld(sq);
      const mesh = new THREE.Mesh(this.squareFillGeom, this.lastMoveMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.005, z);
      this.lastMoveGroup.add(mesh);
    }
  }

  public setCheckSquare(square: Square | null): void {
    this.checkGroup.clear();
    this.checkRingMesh = null;
    if (!square) return;

    const { x, z } = squareToWorld(square);
    const ring = new THREE.Mesh(this.checkRingGeom, this.checkMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.012, z);
    this.checkGroup.add(ring);
    this.checkRingMesh = ring;
  }

  public update(elapsedSec: number): void {
    if (this.checkRingMesh) {
      const pulse = 1 + Math.sin(elapsedSec * 5.0) * 0.06;
      this.checkRingMesh.scale.set(pulse, pulse, 1);
      this.checkMat.opacity = 0.65 + Math.sin(elapsedSec * 5.0) * 0.28;
    }

    if (this.legalPulseMeshes.length > 0) {
      const s = 1 + Math.sin(elapsedSec * 4.2) * 0.055;
      for (const mesh of this.legalPulseMeshes) {
        mesh.scale.set(s, s, 1);
      }
    }
  }
}

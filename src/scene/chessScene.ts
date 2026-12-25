import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Square } from 'chess.js';
import type {
  BoardPiece,
  ExecutedMove,
  LegalMoveInfo,
  PieceColor,
} from '../game/chessEngine';
import { squareToWorld } from '../game/coords';
import { buildChessBoard } from './boardBuilder';
import { BoardHighlights } from './highlights';
import { createStauntonPiece } from './pieceGeometries';
import { createClassicWoodMaterials, type WoodMaterialSet } from './textures';

export type CameraPreset = 'white' | 'black' | 'top';

interface PieceMoveAnim {
  mesh: THREE.Group;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  arcHeight: number;
  startTime: number;
  durationMs: number;
  onComplete?: () => void;
}

interface CaptureFadeAnim {
  mesh: THREE.Group;
  startY: number;
  startTime: number;
  durationMs: number;
}

interface CameraTween {
  startAzimuth: number;
  endAzimuth: number;
  startPolar: number;
  endPolar: number;
  startRadius: number;
  endRadius: number;
  startTime: number;
  durationMs: number;
}

const WHITE_AZIMUTH = 0;
const BLACK_AZIMUTH = Math.PI;
const DEFAULT_POLAR = 0.88; // ~50 deg from zenith (classic ergonomic 3D view)
const TOP_POLAR = 0.14; // Near top-down overhead view

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function shortestAngleDelta(from: number, to: number): number {
  let delta = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export class ChessScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private materials: WoodMaterialSet;
  private highlights: BoardHighlights;

  private tileMeshes: THREE.Mesh[] = [];
  private piecesGroup = new THREE.Group();
  private pieceMap = new Map<Square, THREE.Group>();

  private selectedSquare: Square | null = null;
  private animations: PieceMoveAnim[] = [];
  private captureAnims: CaptureFadeAnim[] = [];
  private cameraTween: CameraTween | null = null;
  private pendingFlipTimeout: number | null = null;

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private activePointers = new Set<number>();
  private tapCandidate: {
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    canceled: boolean;
  } | null = null;

  private onSquareTap: (square: Square) => void;
  private rafId = 0;
  private clock = new THREE.Clock();

  constructor(container: HTMLElement, onSquareTap: (square: Square) => void) {
    this.container = container;
    this.onSquareTap = onSquareTap;

    // Renderer tuned for crisp mobile + desktop performance
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    // Warm classic parlor backdrop
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x16110e);
    this.scene.fog = new THREE.FogExp2(0x16110e, 0.02);

    // Camera & responsive framing
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);

    // OrbitControls tuned for mobile touch
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.85;
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.target.set(0, 0, 0);

    // Cancel automatic camera tween immediately if the user grabs the camera
    this.controls.addEventListener('start', () => {
      this.cancelCameraTransition();
    });

    this.setupLighting();

    // Board, highlights, and pieces layer
    this.materials = createClassicWoodMaterials();
    const builtBoard = buildChessBoard(this.materials);
    this.tileMeshes = builtBoard.tileMeshes;
    this.scene.add(builtBoard.group);

    this.highlights = new BoardHighlights();
    this.scene.add(this.highlights.group);
    this.scene.add(this.piecesGroup);

    // Initial responsive sizing & camera placement (facing White)
    this.updateViewportMetrics(true);
    this.setCameraImmediate('white');

    this.bindEvents();
    this.animate();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0xfff4e0, 0x3b2c22, 0.92);
    this.scene.add(hemi);

    // Warm parlor key light casting soft shadows
    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    keyLight.position.set(7.5, 13.5, 8.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 32;
    const d = 6.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.radius = 3;
    this.scene.add(keyLight);

    // Subtle cool-warm rim light from opposite corner so dark walnut pieces gleam cleanly
    const rimLight = new THREE.DirectionalLight(0xdce7ff, 0.62);
    rimLight.position.set(-8.5, 8.5, -9.0);
    this.scene.add(rimLight);

    // Gentle low front fill
    const fillLight = new THREE.DirectionalLight(0xffdfba, 0.32);
    fillLight.position.set(-4, 4, 8);
    this.scene.add(fillLight);
  }

  /**
   * Computes ideal camera distance so the entire wooden board + frame fits cleanly
   * on narrow portrait mobile phones as well as wide landscape & desktop screens.
   */
  private getIdealRadius(preset: CameraPreset = 'white'): number {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const aspect = width / Math.max(height, 1);

    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const halfTanV = Math.tan(fovRad / 2);
    const halfTanH = halfTanV * aspect;

    // Board + mahogany frame half-width is ~4.7; add breathing room
    const neededHalfW = aspect < 0.75 ? 5.05 : 5.25;
    const neededHalfH = preset === 'top' ? 5.55 : 4.75;

    const distW = neededHalfW / Math.max(halfTanH, 0.15);
    const distH = neededHalfH / Math.max(halfTanV, 0.15);

    return THREE.MathUtils.clamp(Math.max(distW, distH), 11.2, 23.5);
  }

  private updateViewportMetrics(snapRadius = false): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const aspect = width / Math.max(height, 1);

    // Slightly wider FOV in portrait mode keeps the board closer & richer on mobile
    this.camera.fov = aspect < 0.75 ? 48 : 42;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);

    const ideal = this.getIdealRadius();
    this.controls.minDistance = Math.max(6.5, ideal * 0.52);
    this.controls.maxDistance = Math.max(20, ideal * 1.45);

    if (snapRadius) {
      const spherical = new THREE.Spherical().setFromVector3(
        this.camera.position.clone().sub(this.controls.target),
      );
      spherical.radius = ideal;
      this.camera.position.setFromSpherical(spherical).add(this.controls.target);
      this.controls.update();
    }
  }

  public setCameraImmediate(preset: CameraPreset): void {
    this.cancelCameraTransition();
    const radius = this.getIdealRadius(preset);
    const azimuth =
      preset === 'black' ? BLACK_AZIMUTH : WHITE_AZIMUTH;
    const polar = preset === 'top' ? TOP_POLAR : DEFAULT_POLAR;

    const spherical = new THREE.Spherical(radius, polar, azimuth);
    this.camera.position.setFromSpherical(spherical).add(this.controls.target);
    this.camera.lookAt(this.controls.target);
    this.controls.update();
  }

  public transitionCameraTo(preset: CameraPreset, delayMs = 0, durationMs = 680): void {
    this.cancelCameraTransition();

    const startTransition = () => {
      const offset = this.camera.position.clone().sub(this.controls.target);
      const current = new THREE.Spherical().setFromVector3(offset);
      const targetRadius = this.getIdealRadius(preset);

      let targetAzimuth = current.theta;
      let targetPolar = DEFAULT_POLAR;

      if (preset === 'white') {
        targetAzimuth = WHITE_AZIMUTH;
        targetPolar = DEFAULT_POLAR;
      } else if (preset === 'black') {
        targetAzimuth = BLACK_AZIMUTH;
        targetPolar = DEFAULT_POLAR;
      } else if (preset === 'top') {
        // Snap azimuth to nearest player orientation when entering top-down
        const distWhite = Math.abs(shortestAngleDelta(current.theta, WHITE_AZIMUTH));
        const distBlack = Math.abs(shortestAngleDelta(current.theta, BLACK_AZIMUTH));
        targetAzimuth = distWhite <= distBlack ? WHITE_AZIMUTH : BLACK_AZIMUTH;
        targetPolar = TOP_POLAR;
      }

      const deltaAzimuth = shortestAngleDelta(current.theta, targetAzimuth);

      this.cameraTween = {
        startAzimuth: current.theta,
        endAzimuth: current.theta + deltaAzimuth,
        startPolar: current.phi,
        endPolar: targetPolar,
        startRadius: current.radius,
        endRadius: targetRadius,
        startTime: performance.now(),
        durationMs,
      };
    };

    if (delayMs > 0) {
      this.pendingFlipTimeout = window.setTimeout(() => {
        this.pendingFlipTimeout = null;
        startTransition();
      }, delayMs);
    } else {
      startTransition();
    }
  }

  public cancelCameraTransition(): void {
    if (this.pendingFlipTimeout !== null) {
      window.clearTimeout(this.pendingFlipTimeout);
      this.pendingFlipTimeout = null;
    }
    this.cameraTween = null;
  }

  public getCurrentSideOrientation(): PieceColor {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const current = new THREE.Spherical().setFromVector3(offset);
    const distWhite = Math.abs(shortestAngleDelta(current.theta, WHITE_AZIMUTH));
    const distBlack = Math.abs(shortestAngleDelta(current.theta, BLACK_AZIMUTH));
    return distWhite <= distBlack ? 'w' : 'b';
  }

  /**
   * Fully syncs the 3D pieces on the board to match the chess engine state (used on init, undo, reset).
   */
  public syncBoard(pieces: BoardPiece[]): void {
    this.animations = [];
    this.captureAnims = [];
    this.piecesGroup.clear();
    this.pieceMap.clear();
    this.selectedSquare = null;

    for (const p of pieces) {
      const mesh = createStauntonPiece(p.type, p.color, this.materials);
      const { x, z } = squareToWorld(p.square);
      mesh.position.set(x, 0, z);
      mesh.userData.square = p.square;
      this.piecesGroup.add(mesh);
      this.pieceMap.set(p.square, mesh);
    }
  }

  /**
   * Smoothly animates a chess move (slide, Knight hop, castling rook slide, capture fade, promotion swap).
   */
  public animateMove(move: ExecutedMove, onDone?: () => void): void {
    const now = performance.now();

    // Handle captured piece fade/lift out
    if (move.capturedSquare) {
      const victim = this.pieceMap.get(move.capturedSquare);
      if (victim) {
        this.pieceMap.delete(move.capturedSquare);
        this.captureAnims.push({
          mesh: victim,
          startY: victim.position.y,
          startTime: now,
          durationMs: 200,
        });
      }
    }

    // Move main piece
    const movingPiece = this.pieceMap.get(move.from);
    if (movingPiece) {
      this.pieceMap.delete(move.from);
      this.pieceMap.set(move.to, movingPiece);
      movingPiece.userData.square = move.to;

      const dest = squareToWorld(move.to);
      const isKnight = move.piece === 'n';
      const durationMs = isKnight ? 320 : 250;
      const arcHeight = isKnight ? 1.15 : 0.14;

      this.animations.push({
        mesh: movingPiece,
        startPos: movingPiece.position.clone(),
        endPos: new THREE.Vector3(dest.x, 0, dest.z),
        arcHeight,
        startTime: now,
        durationMs,
        onComplete: () => {
          // Swap piece mesh if pawn promoted
          if (move.promotedTo) {
            this.piecesGroup.remove(movingPiece);
            const promotedMesh = createStauntonPiece(
              move.promotedTo,
              move.color,
              this.materials,
            );
            promotedMesh.position.set(dest.x, 0, dest.z);
            promotedMesh.userData.square = move.to;
            this.piecesGroup.add(promotedMesh);
            this.pieceMap.set(move.to, promotedMesh);
          }
          onDone?.();
        },
      });
    } else {
      onDone?.();
    }

    // Animate castling Rook simultaneously
    if (move.castleRookMove) {
      const { from: rFrom, to: rTo } = move.castleRookMove;
      const rookMesh = this.pieceMap.get(rFrom);
      if (rookMesh) {
        this.pieceMap.delete(rFrom);
        this.pieceMap.set(rTo, rookMesh);
        rookMesh.userData.square = rTo;
        const rookDest = squareToWorld(rTo);
        this.animations.push({
          mesh: rookMesh,
          startPos: rookMesh.position.clone(),
          endPos: new THREE.Vector3(rookDest.x, 0, rookDest.z),
          arcHeight: 0.24,
          startTime: now + 35,
          durationMs: 260,
        });
      }
    }
  }

  public setSelectionAndLegalMoves(
    selectedSquare: Square | null,
    legalMoves: LegalMoveInfo[],
  ): void {
    this.selectedSquare = selectedSquare;
    this.highlights.setSelected(selectedSquare);
    this.highlights.setLegalMoves(legalMoves);
  }

  public setLastMove(lastMove: { from: Square; to: Square } | null): void {
    this.highlights.setLastMove(lastMove);
  }

  public setCheckSquare(square: Square | null): void {
    this.highlights.setCheckSquare(square);
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;

    dom.addEventListener('pointerdown', (e) => {
      this.activePointers.add(e.pointerId);
      if (this.activePointers.size > 1) {
        // Multi-touch pinch/zoom cancels tap candidate
        if (this.tapCandidate) this.tapCandidate.canceled = true;
        return;
      }
      this.tapCandidate = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startTime: performance.now(),
        canceled: false,
      };
    });

    dom.addEventListener('pointermove', (e) => {
      if (!this.tapCandidate || this.tapCandidate.pointerId !== e.pointerId) return;
      const dx = e.clientX - this.tapCandidate.startX;
      const dy = e.clientY - this.tapCandidate.startY;
      if (Math.hypot(dx, dy) > 10) {
        this.tapCandidate.canceled = true;
      }
    });

    const handlePointerEnd = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (!this.tapCandidate || this.tapCandidate.pointerId !== e.pointerId) return;

      const candidate = this.tapCandidate;
      this.tapCandidate = null;

      if (e.type !== 'pointerup' || candidate.canceled) return;
      const elapsed = performance.now() - candidate.startTime;
      if (elapsed > 450) return;

      const square = this.pickSquareAt(e.clientX, e.clientY);
      if (square) {
        this.onSquareTap(square);
      }
    };

    dom.addEventListener('pointerup', handlePointerEnd);
    dom.addEventListener('pointercancel', handlePointerEnd);

    window.addEventListener('resize', () => {
      this.updateViewportMetrics(false);
    });

    window.addEventListener('orientationchange', () => {
      window.setTimeout(() => this.updateViewportMetrics(true), 120);
    });
  }

  private pickSquareAt(clientX: number, clientY: number): Square | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // 1. Raycast against 3D pieces first so tapping a tall King/Queen selects its square accurately
    const pieceHits = this.raycaster.intersectObjects(this.piecesGroup.children, true);
    if (pieceHits.length > 0) {
      let obj: THREE.Object3D | null = pieceHits[0].object;
      while (obj) {
        if (obj.userData?.isPieceRoot && obj.userData.square) {
          return obj.userData.square as Square;
        }
        obj = obj.parent;
      }
    }

    // 2. Fallback to board tiles
    const tileHits = this.raycaster.intersectObjects(this.tileMeshes, false);
    if (tileHits.length > 0) {
      const sq = tileHits[0].object.userData?.square as Square | undefined;
      if (sq) return sq;
    }

    return null;
  }

  private updateAnimations(now: number): void {
    // Piece movement animations
    for (let i = this.animations.length - 1; i >= 0; i--) {
      const anim = this.animations[i];
      if (now < anim.startTime) continue;

      const t = Math.min(1, (now - anim.startTime) / anim.durationMs);
      const eased = easeOutCubic(t);

      anim.mesh.position.lerpVectors(anim.startPos, anim.endPos, eased);
      anim.mesh.position.y += Math.sin(t * Math.PI) * anim.arcHeight;

      if (t >= 1) {
        anim.mesh.position.copy(anim.endPos);
        this.animations.splice(i, 1);
        anim.onComplete?.();
      }
    }

    // Captured pieces shrink & float out smoothly
    for (let i = this.captureAnims.length - 1; i >= 0; i--) {
      const cap = this.captureAnims[i];
      const t = Math.min(1, (now - cap.startTime) / cap.durationMs);
      const eased = easeOutCubic(t);
      const scale = Math.max(0.01, 1 - eased);
      cap.mesh.scale.setScalar(scale);
      cap.mesh.position.y = cap.startY + eased * 0.45;

      if (t >= 1) {
        this.piecesGroup.remove(cap.mesh);
        this.captureAnims.splice(i, 1);
      }
    }

    // Subtle lift on currently selected piece (when not mid-move)
    const animatingSet = new Set(this.animations.map((a) => a.mesh));
    for (const [sq, mesh] of this.pieceMap.entries()) {
      if (animatingSet.has(mesh)) continue;
      const targetY = sq === this.selectedSquare ? 0.14 : 0;
      mesh.position.y += (targetY - mesh.position.y) * 0.22;
    }

    // Camera smooth transition (turn auto-flip or preset view)
    if (this.cameraTween) {
      const tw = this.cameraTween;
      const t = Math.min(1, (now - tw.startTime) / tw.durationMs);
      const eased = easeInOutCubic(t);

      const azimuth = THREE.MathUtils.lerp(tw.startAzimuth, tw.endAzimuth, eased);
      const polar = THREE.MathUtils.lerp(tw.startPolar, tw.endPolar, eased);
      const radius = THREE.MathUtils.lerp(tw.startRadius, tw.endRadius, eased);

      const spherical = new THREE.Spherical(radius, polar, azimuth);
      this.camera.position.setFromSpherical(spherical).add(this.controls.target);
      this.camera.lookAt(this.controls.target);

      if (t >= 1) {
        this.cameraTween = null;
      }
    }
  }

  private animate = (): void => {
    this.rafId = requestAnimationFrame(this.animate);
    const now = performance.now();
    const elapsed = this.clock.getElapsedTime();

    this.updateAnimations(now);
    this.highlights.update(elapsed);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.cancelCameraTransition();
    this.controls.dispose();
    this.renderer.dispose();
  }
}

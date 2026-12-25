import './styles/main.css';
import type { Square } from 'chess.js';
import { SoundEffects } from './audio/soundEffects';
import { ChessEngine, type LegalMoveInfo, type PieceType } from './game/chessEngine';
import { ChessScene, type CameraPreset } from './scene/chessScene';
import { HudController } from './ui/hudController';

const AUTO_FLIP_KEY = 'classic-3d-chess.autoflip.v1';

const PIECE_NAMES: Record<PieceType, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

class Classic3DChessApp {
  private engine: ChessEngine;
  private scene: ChessScene;
  private sound: SoundEffects;
  private hud: HudController;

  private selectedSquare: Square | null = null;
  private legalMoves: LegalMoveInfo[] = [];
  private isAnimatingMove = false;
  private autoFlip: boolean;
  private viewCycleIndex = 0;

  constructor() {
    this.engine = new ChessEngine();
    this.sound = new SoundEffects();
    this.autoFlip = this.loadAutoFlipPreference();

    const container = document.getElementById('scene-container');
    if (!container) {
      throw new Error('Missing #scene-container');
    }

    this.scene = new ChessScene(container, (square) => {
      void this.handleSquareTap(square);
    });

    this.hud = new HudController({
      onUndo: () => this.handleUndo(),
      onToggleAutoFlip: () => this.handleToggleAutoFlip(),
      onCycleView: () => this.handleCycleView(),
      onToggleSound: () => this.handleToggleSound(),
      onNewGameConfirmed: () => this.handleNewGame(),
    });

    this.hud.setAutoFlipState(this.autoFlip);
    this.hud.setSoundState(this.sound.isMuted());

    // Initial board sync and camera alignment with whoever's turn it is
    this.syncEverything(true);
  }

  private loadAutoFlipPreference(): boolean {
    try {
      const val = window.localStorage.getItem(AUTO_FLIP_KEY);
      return val === null ? true : val === '1';
    } catch {
      return true;
    }
  }

  private saveAutoFlipPreference(enabled: boolean): void {
    try {
      window.localStorage.setItem(AUTO_FLIP_KEY, enabled ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }

  private syncEverything(snapCamera = false): void {
    const status = this.engine.getGameStatus();
    this.clearSelection();
    this.scene.syncBoard(this.engine.getAllPieces());
    this.scene.setLastMove(this.engine.getLastMove());
    this.scene.setCheckSquare(status.kingInCheckSquare);

    this.hud.updateGameState(
      status,
      this.engine.getCapturedSummary(),
      this.engine.getMoveHistoryPairs(),
      this.engine.canUndo(),
    );

    if (snapCamera) {
      const preset: CameraPreset = status.turn === 'w' ? 'white' : 'black';
      this.scene.setCameraImmediate(preset);
      this.viewCycleIndex = 0;
      this.hud.setViewLabel('View');
    }
  }

  private clearSelection(): void {
    this.selectedSquare = null;
    this.legalMoves = [];
    this.scene.setSelectionAndLegalMoves(null, []);
    const status = this.engine.getGameStatus();
    this.hud.updateSelectionHint(null, status.detail);
  }

  private selectPieceAt(square: Square): void {
    const piece = this.engine.getPieceAt(square);
    if (!piece || piece.color !== this.engine.getTurn()) {
      this.clearSelection();
      return;
    }

    const moves = this.engine.getLegalMoves(square);
    this.selectedSquare = square;
    this.legalMoves = moves;
    this.scene.setSelectionAndLegalMoves(square, moves);
    this.sound.playSelect();

    const pieceLabel = PIECE_NAMES[piece.type];
    const status = this.engine.getGameStatus();
    if (moves.length === 0) {
      this.hud.updateSelectionHint(
        `${pieceLabel} on ${square.toUpperCase()} has no legal moves.`,
        status.detail,
      );
    } else {
      const plural = moves.length === 1 ? 'move' : 'moves';
      this.hud.updateSelectionHint(
        `${pieceLabel} on ${square.toUpperCase()} — ${moves.length} legal ${plural}.`,
        status.detail,
      );
    }
  }

  private async handleSquareTap(square: Square): Promise<void> {
    if (this.isAnimatingMove) return;

    const status = this.engine.getGameStatus();
    if (status.isGameOver) return;

    // 1. If a piece is already selected and user tapped one of its legal destination squares -> move!
    if (this.selectedSquare) {
      const chosenMove = this.legalMoves.find((m) => m.to === square);
      if (chosenMove) {
        await this.executePlayerMove(this.selectedSquare, square);
        return;
      }

      // Tapping the same selected piece again deselects it
      if (square === this.selectedSquare) {
        this.clearSelection();
        return;
      }
    }

    // 2. If user tapped a friendly piece -> select it and show all of its legal moves
    const tappedPiece = this.engine.getPieceAt(square);
    if (tappedPiece && tappedPiece.color === this.engine.getTurn()) {
      this.selectPieceAt(square);
      return;
    }

    // 3. Otherwise clear selection
    this.clearSelection();
  }

  private async executePlayerMove(from: Square, to: Square): Promise<void> {
    let promotion: 'q' | 'r' | 'b' | 'n' | undefined;
    if (this.engine.needsPromotion(from, to)) {
      const choice = await this.hud.promptPromotion(this.engine.getTurn());
      if (!choice) {
        return;
      }
      promotion = choice;
    }

    const result = this.engine.makeMove(from, to, promotion);
    if (!result.ok) {
      this.clearSelection();
      return;
    }

    const { move, status } = result;
    this.clearSelection();
    this.isAnimatingMove = true;

    // Sound cue matching the move type
    if (status.isGameOver) {
      this.sound.playGameOver();
    } else if (status.state === 'check') {
      this.sound.playCheck();
    } else if (move.castleRookMove) {
      this.sound.playCastle();
    } else if (move.captured) {
      this.sound.playCapture();
    } else {
      this.sound.playMove();
    }

    // Update highlights & HUD immediately
    this.scene.setLastMove({ from: move.from, to: move.to });
    this.scene.setCheckSquare(status.kingInCheckSquare);
    this.hud.updateGameState(
      status,
      this.engine.getCapturedSummary(),
      this.engine.getMoveHistoryPairs(),
      this.engine.canUndo(),
    );

    // Animate piece(s) on the 3D board, then smoothly auto-flip camera to next player
    this.scene.animateMove(move, () => {
      this.isAnimatingMove = false;

      if (status.isGameOver) {
        window.setTimeout(() => this.hud.showGameOver(status), 450);
        return;
      }

      if (this.autoFlip) {
        const nextPreset: CameraPreset = status.turn === 'w' ? 'white' : 'black';
        this.scene.transitionCameraTo(nextPreset, 300, 680);
        this.viewCycleIndex = 0;
        this.hud.setViewLabel('View');
      }
    });
  }

  private handleUndo(): void {
    if (this.isAnimatingMove) return;
    if (!this.engine.undo()) return;

    this.sound.playSelect();
    this.syncEverything(false);

    if (this.autoFlip) {
      const activePreset: CameraPreset = this.engine.getTurn() === 'w' ? 'white' : 'black';
      this.scene.transitionCameraTo(activePreset, 0, 520);
      this.viewCycleIndex = 0;
      this.hud.setViewLabel('View');
    }
  }

  private handleToggleAutoFlip(): void {
    this.autoFlip = !this.autoFlip;
    this.saveAutoFlipPreference(this.autoFlip);
    this.hud.setAutoFlipState(this.autoFlip);
    this.sound.playSelect();

    if (this.autoFlip) {
      const activePreset: CameraPreset = this.engine.getTurn() === 'w' ? 'white' : 'black';
      this.scene.transitionCameraTo(activePreset, 0, 520);
    } else {
      this.scene.cancelCameraTransition();
    }
  }

  private handleCycleView(): void {
    // Cycles between: Top-Down -> Opposite Side -> Active Player Side
    const activeTurn = this.engine.getTurn();
    const activePreset: CameraPreset = activeTurn === 'w' ? 'white' : 'black';
    const oppositePreset: CameraPreset = activeTurn === 'w' ? 'black' : 'white';

    this.viewCycleIndex = (this.viewCycleIndex + 1) % 3;

    if (this.viewCycleIndex === 1) {
      this.scene.transitionCameraTo('top', 0, 520);
      this.hud.setViewLabel('Top');
    } else if (this.viewCycleIndex === 2) {
      this.scene.transitionCameraTo(oppositePreset, 0, 560);
      this.hud.setViewLabel(oppositePreset === 'white' ? 'White' : 'Black');
    } else {
      this.scene.transitionCameraTo(activePreset, 0, 560);
      this.hud.setViewLabel('View');
    }
    this.sound.playSelect();
  }

  private handleToggleSound(): void {
    const muted = this.sound.toggleMute();
    this.hud.setSoundState(muted);
  }

  private handleNewGame(): void {
    this.isAnimatingMove = false;
    this.engine.reset();
    this.sound.playMove();
    this.syncEverything(true);
  }
}

new Classic3DChessApp();

import { Chess, type Move, type Square } from 'chess.js';

export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

export interface BoardPiece {
  square: Square;
  type: PieceType;
  color: PieceColor;
}

export interface LegalMoveInfo {
  from: Square;
  to: Square;
  san: string;
  isCapture: boolean;
  isEnPassant: boolean;
  isCastle: 'kingside' | 'queenside' | null;
  isPromotion: boolean;
  capturedSquare: Square | null;
}

export interface ExecutedMove {
  from: Square;
  to: Square;
  piece: PieceType;
  color: PieceColor;
  san: string;
  captured?: PieceType;
  capturedSquare?: Square;
  promotedTo?: PromotionPiece;
  castleRookMove?: { from: Square; to: Square };
  isEnPassant: boolean;
}

export type GameStateKind =
  | 'playing'
  | 'check'
  | 'checkmate'
  | 'stalemate'
  | 'draw_threefold'
  | 'draw_insufficient'
  | 'draw_fifty_move'
  | 'draw';

export interface GameStatus {
  state: GameStateKind;
  turn: PieceColor;
  winner: PieceColor | null;
  kingInCheckSquare: Square | null;
  isGameOver: boolean;
  headline: string;
  detail: string;
}

export interface CapturedSummary {
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  whiteAdvantage: number;
  blackAdvantage: number;
}

export interface MovePair {
  moveNumber: number;
  white?: string;
  black?: string;
}

const STORAGE_KEY = 'classic-3d-chess.pgn.v1';

const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const CAPTURE_SORT_ORDER: Record<PieceType, number> = {
  q: 0,
  r: 1,
  b: 2,
  n: 3,
  p: 4,
  k: 5,
};

export interface SimpleStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class ChessEngine {
  private chess: Chess;
  private storage: SimpleStorage | null;

  constructor(storage?: SimpleStorage | null) {
    this.chess = new Chess();
    if (storage !== undefined) {
      this.storage = storage;
    } else if (typeof window !== 'undefined' && 'localStorage' in window) {
      this.storage = window.localStorage;
    } else {
      this.storage = null;
    }
    this.loadFromStorage();
  }

  public getTurn(): PieceColor {
    return this.chess.turn();
  }

  public getFen(): string {
    return this.chess.fen();
  }

  public getPgn(): string {
    return this.chess.pgn();
  }

  public loadFen(fen: string): void {
    this.chess.load(fen);
    this.saveToStorage();
  }

  public getPieceAt(square: Square): BoardPiece | null {
    const piece = this.chess.get(square);
    if (!piece) return null;
    return {
      square,
      type: piece.type,
      color: piece.color,
    };
  }

  public getAllPieces(): BoardPiece[] {
    const pieces: BoardPiece[] = [];
    const board = this.chess.board();
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const cell = board[row][col];
        if (cell) {
          pieces.push({
            square: cell.square,
            type: cell.type,
            color: cell.color,
          });
        }
      }
    }
    return pieces;
  }

  /**
   * Returns all legal destination moves for a piece at the given square.
   * Deduplicates promotion targets so each reachable square appears once.
   */
  public getLegalMoves(square: Square): LegalMoveInfo[] {
    const piece = this.chess.get(square);
    if (!piece || piece.color !== this.chess.turn() || this.chess.isGameOver()) {
      return [];
    }

    const verboseMoves = this.chess.moves({ square, verbose: true });
    const byDestination = new Map<Square, LegalMoveInfo>();

    for (const m of verboseMoves) {
      if (byDestination.has(m.to)) {
        continue;
      }

      const isEnPassant = m.isEnPassant();
      const isCapture = m.isCapture() || isEnPassant;
      const isCastle: 'kingside' | 'queenside' | null = m.isKingsideCastle()
        ? 'kingside'
        : m.isQueensideCastle()
          ? 'queenside'
          : null;
      const capturedSquare: Square | null = isEnPassant
        ? (`${m.to[0]}${m.from[1]}` as Square)
        : isCapture
          ? m.to
          : null;

      byDestination.set(m.to, {
        from: m.from,
        to: m.to,
        san: m.san,
        isCapture,
        isEnPassant,
        isCastle,
        isPromotion: m.isPromotion(),
        capturedSquare,
      });
    }

    return Array.from(byDestination.values());
  }

  public needsPromotion(from: Square, to: Square): boolean {
    const moves = this.chess.moves({ square: from, verbose: true });
    return moves.some((m) => m.to === to && m.isPromotion());
  }

  public makeMove(
    from: Square,
    to: Square,
    promotion?: PromotionPiece,
  ): { ok: true; move: ExecutedMove; status: GameStatus } | { ok: false; needsPromotion: boolean } {
    if (this.needsPromotion(from, to) && !promotion) {
      return { ok: false, needsPromotion: true };
    }

    let result: Move;
    try {
      result = this.chess.move({
        from,
        to,
        ...(promotion ? { promotion } : {}),
      });
    } catch {
      return { ok: false, needsPromotion: false };
    }

    const isEnPassant = result.isEnPassant();
    let capturedSquare: Square | undefined;
    if (isEnPassant) {
      capturedSquare = `${result.to[0]}${result.from[1]}` as Square;
    } else if (result.captured) {
      capturedSquare = result.to;
    }

    let castleRookMove: { from: Square; to: Square } | undefined;
    if (result.isKingsideCastle()) {
      castleRookMove =
        result.color === 'w'
          ? { from: 'h1', to: 'f1' }
          : { from: 'h8', to: 'f8' };
    } else if (result.isQueensideCastle()) {
      castleRookMove =
        result.color === 'w'
          ? { from: 'a1', to: 'd1' }
          : { from: 'a8', to: 'd8' };
    }

    const executed: ExecutedMove = {
      from: result.from,
      to: result.to,
      piece: result.piece,
      color: result.color,
      san: result.san,
      captured: result.captured,
      capturedSquare,
      promotedTo: result.promotion as PromotionPiece | undefined,
      castleRookMove,
      isEnPassant,
    };

    this.saveToStorage();

    return {
      ok: true,
      move: executed,
      status: this.getGameStatus(),
    };
  }

  public canUndo(): boolean {
    return this.chess.history().length > 0;
  }

  public undo(): boolean {
    const undone = this.chess.undo();
    if (!undone) return false;
    this.saveToStorage();
    return true;
  }

  public reset(): void {
    this.chess.reset();
    this.clearStorage();
  }

  public getLastMove(): { from: Square; to: Square } | null {
    const history = this.chess.history({ verbose: true });
    if (history.length === 0) return null;
    const last = history[history.length - 1];
    return { from: last.from, to: last.to };
  }

  public getMoveCount(): number {
    return this.chess.history().length;
  }

  public getMoveHistoryPairs(): MovePair[] {
    const sans = this.chess.history();
    const pairs: MovePair[] = [];
    for (let i = 0; i < sans.length; i += 2) {
      pairs.push({
        moveNumber: Math.floor(i / 2) + 1,
        white: sans[i],
        black: sans[i + 1],
      });
    }
    return pairs;
  }

  public getCapturedSummary(): CapturedSummary {
    const history = this.chess.history({ verbose: true });
    const capturedByWhite: PieceType[] = [];
    const capturedByBlack: PieceType[] = [];

    for (const m of history) {
      if (m.captured) {
        if (m.color === 'w') {
          capturedByWhite.push(m.captured);
        } else {
          capturedByBlack.push(m.captured);
        }
      }
    }

    capturedByWhite.sort((a, b) => CAPTURE_SORT_ORDER[a] - CAPTURE_SORT_ORDER[b]);
    capturedByBlack.sort((a, b) => CAPTURE_SORT_ORDER[a] - CAPTURE_SORT_ORDER[b]);

    let whiteMaterial = 0;
    let blackMaterial = 0;
    for (const piece of this.getAllPieces()) {
      const value = PIECE_VALUES[piece.type];
      if (piece.color === 'w') whiteMaterial += value;
      else blackMaterial += value;
    }

    const diff = whiteMaterial - blackMaterial;

    return {
      capturedByWhite,
      capturedByBlack,
      whiteAdvantage: diff > 0 ? diff : 0,
      blackAdvantage: diff < 0 ? -diff : 0,
    };
  }

  public getGameStatus(): GameStatus {
    const turn = this.chess.turn();
    const activeName = turn === 'w' ? 'White' : 'Black';
    const opponent: PieceColor = turn === 'w' ? 'b' : 'w';
    const opponentName = opponent === 'w' ? 'White' : 'Black';
    const kingInCheckSquare = this.chess.inCheck() ? this.findKingSquare(turn) : null;

    if (this.chess.isCheckmate()) {
      return {
        state: 'checkmate',
        turn,
        winner: opponent,
        kingInCheckSquare,
        isGameOver: true,
        headline: `Checkmate — ${opponentName} Wins`,
        detail: `${activeName}'s King has no escape.`,
      };
    }

    if (this.chess.isStalemate()) {
      return {
        state: 'stalemate',
        turn,
        winner: null,
        kingInCheckSquare: null,
        isGameOver: true,
        headline: 'Draw by Stalemate',
        detail: `${activeName} has no legal moves.`,
      };
    }

    if (this.chess.isThreefoldRepetition()) {
      return {
        state: 'draw_threefold',
        turn,
        winner: null,
        kingInCheckSquare: null,
        isGameOver: true,
        headline: 'Draw by Repetition',
        detail: 'The same position occurred three times.',
      };
    }

    if (this.chess.isInsufficientMaterial()) {
      return {
        state: 'draw_insufficient',
        turn,
        winner: null,
        kingInCheckSquare: null,
        isGameOver: true,
        headline: 'Draw — Insufficient Material',
        detail: 'Neither side has enough pieces to force checkmate.',
      };
    }

    if (this.chess.isDrawByFiftyMoves()) {
      return {
        state: 'draw_fifty_move',
        turn,
        winner: null,
        kingInCheckSquare: null,
        isGameOver: true,
        headline: 'Draw — 50-Move Rule',
        detail: 'Fifty moves completed without a capture or pawn move.',
      };
    }

    if (this.chess.isDraw()) {
      return {
        state: 'draw',
        turn,
        winner: null,
        kingInCheckSquare: null,
        isGameOver: true,
        headline: 'Game Drawn',
        detail: 'The game ended in a draw.',
      };
    }

    if (this.chess.inCheck()) {
      return {
        state: 'check',
        turn,
        winner: null,
        kingInCheckSquare,
        isGameOver: false,
        headline: `${activeName} is in Check`,
        detail: `${activeName} must protect the King.`,
      };
    }

    return {
      state: 'playing',
      turn,
      winner: null,
      kingInCheckSquare: null,
      isGameOver: false,
      headline: `${activeName}'s Turn`,
      detail: 'Tap a piece to see all legal moves.',
    };
  }

  private findKingSquare(color: PieceColor): Square | null {
    for (const p of this.getAllPieces()) {
      if (p.type === 'k' && p.color === color) {
        return p.square;
      }
    }
    return null;
  }

  private saveToStorage(): void {
    if (!this.storage) return;
    try {
      const pgn = this.chess.pgn();
      if (pgn.trim().length > 0) {
        this.storage.setItem(STORAGE_KEY, pgn);
      } else {
        this.storage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota or private-browsing errors
    }
  }

  private loadFromStorage(): void {
    if (!this.storage) return;
    try {
      const saved = this.storage.getItem(STORAGE_KEY);
      if (saved && saved.trim().length > 0) {
        this.chess.loadPgn(saved);
      }
    } catch {
      this.chess.reset();
    }
  }

  private clearStorage(): void {
    if (!this.storage) return;
    try {
      this.storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}

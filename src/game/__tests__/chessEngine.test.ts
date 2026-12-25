import { describe, expect, it } from 'vitest';
import { ChessEngine, type SimpleStorage } from '../chessEngine';

function createMemoryStorage(): SimpleStorage {
  const store = new Map<string, string>();
  return {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
}

describe('ChessEngine', () => {
  it('returns all legal opening moves when pressing pawns, knights, or blocked pieces', () => {
    const engine = new ChessEngine(null);

    const e2Moves = engine.getLegalMoves('e2');
    expect(e2Moves.map((m) => m.to).sort()).toEqual(['e3', 'e4']);
    expect(e2Moves.every((m) => !m.isCapture)).toBe(true);

    const g1Moves = engine.getLegalMoves('g1');
    expect(g1Moves.map((m) => m.to).sort()).toEqual(['f3', 'h3']);

    // Blocked rook and opponent piece return empty legal moves
    expect(engine.getLegalMoves('a1')).toEqual([]);
    expect(engine.getLegalMoves('e7')).toEqual([]);
  });

  it('restricts legal moves for a pinned piece', () => {
    const engine = new ChessEngine(null);
    // White King on e1, White Knight on e2 pinned by Black Rook on e8
    engine.loadFen('4r2k/8/8/8/8/8/4N3/4K3 w - - 0 1');
    expect(engine.getLegalMoves('e2')).toEqual([]);

    // White Rook on e2 can only move along the e-file (including capturing e8)
    engine.loadFen('4r2k/8/8/8/8/8/4R3/4K3 w - - 0 1');
    const rookMoves = engine.getLegalMoves('e2');
    expect(rookMoves.map((m) => m.to).sort()).toEqual(['e3', 'e4', 'e5', 'e6', 'e7', 'e8']);
    expect(rookMoves.find((m) => m.to === 'e8')?.isCapture).toBe(true);
  });

  it('handles kingside castling with rook movement metadata', () => {
    const engine = new ChessEngine(null);
    engine.loadFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');

    const kingMoves = engine.getLegalMoves('e1');
    const castleKingside = kingMoves.find((m) => m.to === 'g1');
    const castleQueenside = kingMoves.find((m) => m.to === 'c1');
    expect(castleKingside?.isCastle).toBe('kingside');
    expect(castleQueenside?.isCastle).toBe('queenside');

    const res = engine.makeMove('e1', 'g1');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.move.castleRookMove).toEqual({ from: 'h1', to: 'f1' });
    }
    expect(engine.getPieceAt('f1')?.type).toBe('r');
  });

  it('handles en passant capture and identifies the actual captured pawn square', () => {
    const engine = new ChessEngine(null);
    engine.makeMove('e2', 'e4');
    engine.makeMove('a7', 'a6');
    engine.makeMove('e4', 'e5');
    engine.makeMove('d7', 'd5');

    const epMove = engine.getLegalMoves('e5').find((m) => m.to === 'd6');
    expect(epMove).toBeDefined();
    expect(epMove?.isEnPassant).toBe(true);
    expect(epMove?.isCapture).toBe(true);
    expect(epMove?.capturedSquare).toBe('d5');

    const res = engine.makeMove('e5', 'd6');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.move.isEnPassant).toBe(true);
      expect(res.move.capturedSquare).toBe('d5');
    }
    expect(engine.getPieceAt('d5')).toBeNull();
  });

  it('deduplicates promotion destinations and requires promotion choice before executing', () => {
    const engine = new ChessEngine(null);
    engine.loadFen('7k/4P3/8/8/8/8/8/4K3 w - - 0 1');

    const legal = engine.getLegalMoves('e7');
    expect(legal).toHaveLength(1);
    expect(legal[0].to).toBe('e8');
    expect(legal[0].isPromotion).toBe(true);

    const withoutChoice = engine.makeMove('e7', 'e8');
    expect(withoutChoice).toEqual({ ok: false, needsPromotion: true });

    const withChoice = engine.makeMove('e7', 'e8', 'n');
    expect(withChoice.ok).toBe(true);
    if (withChoice.ok) {
      expect(withChoice.move.promotedTo).toBe('n');
    }
    expect(engine.getPieceAt('e8')?.type).toBe('n');
  });

  it('detects checkmate, stalemate, captures, material advantage, undo, and persistence', () => {
    const storage = createMemoryStorage();
    const engine = new ChessEngine(storage);

    // Fool's mate
    engine.makeMove('f2', 'f3');
    engine.makeMove('e7', 'e5');
    engine.makeMove('g2', 'g4');
    const mateRes = engine.makeMove('d8', 'h4');

    expect(mateRes.ok).toBe(true);
    expect(engine.getGameStatus().state).toBe('checkmate');
    expect(engine.getGameStatus().winner).toBe('b');
    expect(engine.getGameStatus().kingInCheckSquare).toBe('e1');

    // Persistence restores exact PGN and move history
    const restored = new ChessEngine(storage);
    expect(restored.getGameStatus().state).toBe('checkmate');
    expect(restored.getMoveHistoryPairs()).toEqual([
      { moveNumber: 1, white: 'f3', black: 'e5' },
      { moveNumber: 2, white: 'g4', black: 'Qh4#' },
    ]);

    // Undo brings game back into play
    expect(restored.undo()).toBe(true);
    expect(restored.getGameStatus().state).toBe('playing');
    expect(restored.getTurn()).toBe('b');

    // Captured piece and material tracking
    restored.reset();
    restored.makeMove('e2', 'e4');
    restored.makeMove('d7', 'd5');
    restored.makeMove('e4', 'd5');
    const summary = restored.getCapturedSummary();
    expect(summary.capturedByWhite).toEqual(['p']);
    expect(summary.whiteAdvantage).toBe(1);
    expect(summary.blackAdvantage).toBe(0);

    // Stalemate detection
    restored.loadFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
    expect(restored.getGameStatus().state).toBe('stalemate');
    expect(restored.getGameStatus().isGameOver).toBe(true);
  });
});

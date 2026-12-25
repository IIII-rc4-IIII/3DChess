import type { Square } from 'chess.js';

export const SQUARE_SIZE = 1.0;
export const BOARD_SIZE = 8 * SQUARE_SIZE;

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

export interface SquareGridCoords {
  file: number; // 0 (a) .. 7 (h)
  rank: number; // 0 (1) .. 7 (8)
}

export interface WorldXZ {
  x: number;
  z: number;
}

export function squareToCoords(square: Square): SquareGridCoords {
  const file = square.charCodeAt(0) - 97; // 'a' = 97
  const rank = parseInt(square[1], 10) - 1;
  return { file, rank };
}

export function coordsToSquare(file: number, rank: number): Square | null {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) {
    return null;
  }
  return `${FILES[file]}${RANKS[rank]}` as Square;
}

/**
 * Standard chess board coloring: a1 is dark, h1 is light.
 */
export function isLightSquare(square: Square): boolean {
  const { file, rank } = squareToCoords(square);
  return (file + rank) % 2 === 1;
}

/**
 * Converts a chess square into 3D world XZ coordinates.
 * Board is centered at (0, 0). White pieces sit along +Z (ranks 1-2) looking toward -Z.
 */
export function squareToWorld(square: Square): WorldXZ {
  const { file, rank } = squareToCoords(square);
  return {
    x: (file - 3.5) * SQUARE_SIZE,
    z: (3.5 - rank) * SQUARE_SIZE,
  };
}

/**
 * Converts a 3D world XZ point on the board plane back into a chess square.
 */
export function worldToSquare(x: number, z: number): Square | null {
  const file = Math.floor(x / SQUARE_SIZE + 4);
  const rank = Math.floor(4 - z / SQUARE_SIZE);
  return coordsToSquare(file, rank);
}

export function getAllSquares(): Square[] {
  const squares: Square[] = [];
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const sq = coordsToSquare(file, rank);
      if (sq) squares.push(sq);
    }
  }
  return squares;
}

import { describe, expect, it } from 'vitest';
import {
  coordsToSquare,
  getAllSquares,
  isLightSquare,
  squareToCoords,
  squareToWorld,
  worldToSquare,
} from '../coords';

describe('board coordinate mapping', () => {
  it('maps board corners accurately between algebraic and 3D world space', () => {
    expect(squareToCoords('a1')).toEqual({ file: 0, rank: 0 });
    expect(squareToCoords('h8')).toEqual({ file: 7, rank: 7 });

    expect(squareToWorld('a1')).toEqual({ x: -3.5, z: 3.5 });
    expect(squareToWorld('h1')).toEqual({ x: 3.5, z: 3.5 });
    expect(squareToWorld('a8')).toEqual({ x: -3.5, z: -3.5 });
    expect(squareToWorld('h8')).toEqual({ x: 3.5, z: -3.5 });
  });

  it('round-trips all 64 squares cleanly', () => {
    const squares = getAllSquares();
    expect(squares).toHaveLength(64);

    for (const sq of squares) {
      const world = squareToWorld(sq);
      expect(worldToSquare(world.x, world.z)).toBe(sq);
    }
  });

  it('returns null for out-of-bounds world coordinates', () => {
    expect(worldToSquare(-4.01, 0)).toBeNull();
    expect(worldToSquare(4.01, 0)).toBeNull();
    expect(worldToSquare(0, 4.01)).toBeNull();
    expect(worldToSquare(0, -4.01)).toBeNull();
    expect(coordsToSquare(-1, 0)).toBeNull();
    expect(coordsToSquare(0, 8)).toBeNull();
  });

  it('follows standard chess square colors (a1 dark, h1 light)', () => {
    expect(isLightSquare('a1')).toBe(false);
    expect(isLightSquare('h1')).toBe(true);
    expect(isLightSquare('a8')).toBe(true);
    expect(isLightSquare('h8')).toBe(false);
  });
});

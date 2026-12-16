import type { PawnState, Seat, Wall } from '../types';
import { WALL_GRID, blockedEdges } from './board';
import { shortestPath } from './pathfinding';

export type WallError =
  | 'no-walls-left'
  | 'out-of-bounds'
  | 'overlap'
  | 'crossing'
  | 'blocks-path';

export const WALL_ERROR_MESSAGES: Readonly<Record<WallError, string>> = {
  'no-walls-left': 'You have no walls left.',
  'out-of-bounds': 'That wall would stick out of the board.',
  overlap: 'That overlaps a wall that is already there.',
  crossing: 'Walls cannot cross each other.',
  'blocks-path': 'That would cut a player off from the centre.',
};

const isWallSlot = (n: number) => Number.isInteger(n) && n >= 0 && n < WALL_GRID;

/** Geometry only: bounds, overlap and crossing. */
export function wallShapeError(walls: readonly Wall[], wall: Wall): WallError | null {
  if (
    !isWallSlot(wall.row) || !isWallSlot(wall.col) ||
    (wall.orientation !== 'horizontal' && wall.orientation !== 'vertical')
  ) {
    return 'out-of-bounds';
  }
  for (const other of walls) {
    const sameAnchor = other.row === wall.row && other.col === wall.col;
    if (other.orientation !== wall.orientation) {
      if (sameAnchor) return 'crossing';
      continue;
    }
    const overlaps = wall.orientation === 'horizontal'
      ? other.row === wall.row && Math.abs(other.col - wall.col) <= 1
      : other.col === wall.col && Math.abs(other.row - wall.row) <= 1;
    if (overlaps) return 'overlap';
  }
  return null;
}

/** Full validation, including that every pawn keeps a route to the centre. Never mutates. */
export function wallError(
  pawns: readonly PawnState[],
  walls: readonly Wall[],
  seat: Seat,
  wall: Wall,
): WallError | null {
  const owner = pawns.find((p) => p.seat === seat);
  if (!owner || owner.wallsLeft <= 0) return 'no-walls-left';
  const shape = wallShapeError(walls, wall);
  if (shape) return shape;
  const blocked = blockedEdges([...walls, wall]);
  return pawns.every((p) => shortestPath(p.position, blocked)) ? null : 'blocks-path';
}

export function hasAnyLegalWall(
  pawns: readonly PawnState[],
  walls: readonly Wall[],
  seat: Seat,
): boolean {
  const owner = pawns.find((p) => p.seat === seat);
  if (!owner || owner.wallsLeft <= 0) return false;
  for (let row = 0; row < WALL_GRID; row++) {
    for (let col = 0; col < WALL_GRID; col++) {
      for (const orientation of ['horizontal', 'vertical'] as const) {
        if (!wallError(pawns, walls, seat, { row, col, orientation })) return true;
      }
    }
  }
  return false;
}

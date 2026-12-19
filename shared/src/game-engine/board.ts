import type { Position, Seat, Wall } from '../types';

export const BOARD_SIZE = 11;
export const WALL_GRID = BOARD_SIZE - 1;
export const WALLS_PER_PLAYER = 10;
export const PLAYER_COUNT = 4;
export const MIN_PLAYERS = 2;
export const SEATS: readonly Seat[] = [0, 1, 2, 3];
export const CENTER: Readonly<Position> = { row: 5, col: 5 };

export const START_POSITIONS: Readonly<Record<Seat, Position>> = {
  0: { row: 0, col: 5 },
  1: { row: 5, col: 10 },
  2: { row: 10, col: 5 },
  3: { row: 5, col: 0 },
};

export const DIRECTIONS: readonly Position[] = [
  { row: -1, col: 0 },
  { row: 0, col: 1 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
];

export const inBounds = ({ row, col }: Position): boolean =>
  Number.isInteger(row) && Number.isInteger(col) &&
  row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;

export const samePosition = (a: Position, b: Position): boolean => a.row === b.row && a.col === b.col;

export const step = (from: Position, dir: Position): Position => ({
  row: from.row + dir.row,
  col: from.col + dir.col,
});

export const cellIndex = ({ row, col }: Position): number => row * BOARD_SIZE + col;

const edgeKey = (a: Position, b: Position): number => {
  const x = cellIndex(a);
  const y = cellIndex(b);
  return x < y ? x * 1000 + y : y * 1000 + x;
};

/** The set of cell-to-cell edges closed by the given walls. */
export type BlockedEdges = ReadonlySet<number>;

export function blockedEdges(walls: readonly Wall[]): BlockedEdges {
  const blocked = new Set<number>();
  for (const { row, col, orientation } of walls) {
    if (orientation === 'horizontal') {
      blocked.add(edgeKey({ row, col }, { row: row + 1, col }));
      blocked.add(edgeKey({ row, col: col + 1 }, { row: row + 1, col: col + 1 }));
    } else {
      blocked.add(edgeKey({ row, col }, { row, col: col + 1 }));
      blocked.add(edgeKey({ row: row + 1, col }, { row: row + 1, col: col + 1 }));
    }
  }
  return blocked;
}

/** True when a pawn can cross from `a` to the orthogonally adjacent cell `b`. */
export const isOpen = (blocked: BlockedEdges, a: Position, b: Position): boolean =>
  inBounds(a) && inBounds(b) && !blocked.has(edgeKey(a, b));

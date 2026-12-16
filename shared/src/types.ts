/** Seat number. 0 = top, 1 = right, 2 = bottom, 3 = left (clockwise turn order). */
export type Seat = 0 | 1 | 2 | 3;

export interface Position {
  row: number;
  col: number;
}

export type Orientation = 'horizontal' | 'vertical';

/**
 * A wall is anchored on the grid intersection below-right of cell (row, col),
 * with row and col in 0..9. It spans two cells.
 */
export interface Wall {
  row: number;
  col: number;
  orientation: Orientation;
}

export interface PlacedWall extends Wall {
  seat: Seat;
}

export interface PawnState {
  seat: Seat;
  position: Position;
  wallsLeft: number;
}

export type MoveRecord =
  | { turn: number; seat: Seat; type: 'move'; from: Position; to: Position }
  | { turn: number; seat: Seat; type: 'wall'; wall: Wall }
  | { turn: number; seat: Seat; type: 'skip' };

export interface GameState {
  matchId: number;
  pawns: PawnState[];
  walls: PlacedWall[];
  currentSeat: Seat;
  /** Increments on every turn, including skipped turns. */
  turnNumber: number;
  status: 'playing' | 'finished';
  /** null while playing, or in the theoretical case that nobody can act. */
  winner: Seat | null;
  history: MoveRecord[];
}

export type GameAction = { type: 'move'; to: Position } | { type: 'wall'; wall: Wall };

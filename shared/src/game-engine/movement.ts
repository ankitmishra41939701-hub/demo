import type { PawnState, Position, Seat, Wall } from '../types';
import { DIRECTIONS, blockedEdges, inBounds, isOpen, samePosition, step } from './board';

/**
 * All destinations the pawn in `seat` may move to.
 *
 * Jumping: when a neighbour is occupied, jump straight over it. If a wall or the
 * board edge prevents that, step diagonally to either side of the neighbour.
 * If another pawn sits behind the neighbour there is no jump in that direction,
 * because two pawns can never be jumped and the rules only open the diagonals
 * for walls and edges.
 */
export function legalMoves(
  pawns: readonly PawnState[],
  walls: readonly Wall[],
  seat: Seat,
): Position[] {
  const me = pawns.find((p) => p.seat === seat);
  if (!me) return [];
  const blocked = blockedEdges(walls);
  const occupied = (cell: Position) => pawns.some((p) => samePosition(p.position, cell));
  const moves: Position[] = [];
  const add = (cell: Position) => {
    if (!moves.some((m) => samePosition(m, cell))) moves.push(cell);
  };

  for (const dir of DIRECTIONS) {
    const next = step(me.position, dir);
    if (!isOpen(blocked, me.position, next)) continue;
    if (!occupied(next)) {
      add(next);
      continue;
    }

    const beyond = step(next, dir);
    if (inBounds(beyond) && isOpen(blocked, next, beyond)) {
      if (!occupied(beyond)) add(beyond);
      continue;
    }

    const sides: Position[] = [
      { row: dir.col, col: dir.row },
      { row: -dir.col, col: -dir.row },
    ];
    for (const side of sides) {
      const diagonal = step(next, side);
      if (isOpen(blocked, next, diagonal) && !occupied(diagonal)) add(diagonal);
    }
  }
  return moves;
}

export const isLegalMove = (
  pawns: readonly PawnState[],
  walls: readonly Wall[],
  seat: Seat,
  to: Position,
): boolean => legalMoves(pawns, walls, seat).some((m) => samePosition(m, to));

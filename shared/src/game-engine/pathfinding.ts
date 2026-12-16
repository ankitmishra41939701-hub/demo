import type { Position, Wall } from '../types';
import {
  BOARD_SIZE, CENTER, DIRECTIONS, blockedEdges, cellIndex, inBounds, isOpen, samePosition, step,
  type BlockedEdges,
} from './board';

/**
 * Breadth-first search over the board graph. Pawns are ignored because they
 * move; only walls can cut a route permanently.
 * Returns the cells from `start` to `goal` inclusive, or null if unreachable.
 */
export function shortestPath(
  start: Position,
  walls: readonly Wall[] | BlockedEdges,
  goal: Position = CENTER,
): Position[] | null {
  const blocked = walls instanceof Set ? walls : blockedEdges(walls as readonly Wall[]);
  if (!inBounds(start) || !inBounds(goal)) return null;

  const previous = new Array<Position | null | undefined>(BOARD_SIZE * BOARD_SIZE);
  previous[cellIndex(start)] = null;
  const queue: Position[] = [start];

  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]!;
    if (samePosition(current, goal)) {
      const path: Position[] = [];
      for (let at: Position | null = current; at; at = previous[cellIndex(at)] ?? null) path.push(at);
      return path.reverse();
    }
    for (const dir of DIRECTIONS) {
      const next = step(current, dir);
      if (!isOpen(blocked, current, next) || previous[cellIndex(next)] !== undefined) continue;
      previous[cellIndex(next)] = current;
      queue.push(next);
    }
  }
  return null;
}

export function pathDistance(start: Position, walls: readonly Wall[]): number | null {
  const path = shortestPath(start, walls);
  return path ? path.length - 1 : null;
}

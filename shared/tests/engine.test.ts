import { describe, expect, it } from 'vitest';
import {
  CENTER, SEATS, advanceTurn, applyAction, createGame, hasAnyLegalWall, legalMoves,
  normalizeName, normalizeRoomCode, pathDistance, shortestPath, wallError,
  type GameState, type PawnState, type Position, type Seat, type Wall,
} from '../src';

const p = (row: number, col: number): Position => ({ row, col });
const h = (row: number, col: number): Wall => ({ row, col, orientation: 'horizontal' });
const v = (row: number, col: number): Wall => ({ row, col, orientation: 'vertical' });

/** Seats not listed are parked in corners, out of the way. */
function pawns(...positions: Position[]): PawnState[] {
  const parked = [p(0, 0), p(0, 10), p(10, 10), p(10, 0)];
  return SEATS.map((seat) => ({ seat, position: positions[seat] ?? parked[seat]!, wallsLeft: 10 }));
}
const moves = (list: PawnState[], walls: Wall[] = [], seat: Seat = 0) =>
  legalMoves(list, walls, seat).map((m) => `${m.row},${m.col}`).sort();

describe('setup', () => {
  it('uses the four side-centre starts, 10 walls each and seat 0 first', () => {
    const game = createGame();
    expect(game.pawns.map((x) => x.position)).toEqual([p(0, 5), p(5, 10), p(10, 5), p(5, 0)]);
    expect(game.pawns.every((x) => x.wallsLeft === 10)).toBe(true);
    expect(game.currentSeat).toBe(0);
  });
});

describe('movement', () => {
  it('moves one cell in four directions, never diagonally', () => {
    expect(moves(pawns(p(3, 3)))).toEqual(['2,3', '3,2', '3,4', '4,3']);
  });
  it('stays on the board', () => {
    expect(moves(pawns(p(0, 4)))).toEqual(['0,3', '0,5', '1,4']);
  });
  it('is stopped by horizontal and vertical walls', () => {
    expect(moves(pawns(p(3, 3)), [h(3, 3)])).toEqual(['2,3', '3,2', '3,4']);
    expect(moves(pawns(p(3, 3)), [v(2, 3)])).toEqual(['2,3', '3,2', '4,3']);
  });
  it('cannot occupy another pawn and jumps straight over it', () => {
    expect(moves(pawns(p(3, 3), p(4, 3)))).toEqual(['2,3', '3,2', '3,4', '5,3']);
  });
  it('jumps diagonally when a wall is behind the neighbour', () => {
    expect(moves(pawns(p(3, 3), p(4, 3)), [h(4, 3)])).toEqual(['2,3', '3,2', '3,4', '4,2', '4,4']);
  });
  it('respects walls on the diagonal side', () => {
    expect(moves(pawns(p(3, 3), p(4, 3)), [h(4, 3), v(4, 3)])).toEqual(['2,3', '3,2', '3,4', '4,2']);
  });
  it('jumps diagonally at the board edge', () => {
    expect(moves(pawns(p(1, 3), p(0, 3)))).toEqual(['0,2', '0,4', '1,2', '1,4', '2,3']);
  });
  it('cannot jump when a wall separates the two pawns', () => {
    expect(moves(pawns(p(3, 3), p(4, 3)), [h(3, 3)])).toEqual(['2,3', '3,2', '3,4']);
  });
  it('never jumps two pawns', () => {
    expect(moves(pawns(p(3, 3), p(4, 3), p(5, 3)))).toEqual(['2,3', '3,2', '3,4']);
  });
  it('handles several adjacent pawns at once', () => {
    expect(moves(pawns(p(3, 3), p(4, 3), p(3, 4), p(2, 3)))).toEqual(['1,3', '3,2', '3,5', '5,3']);
  });
  it('rejects illegal and out-of-turn moves without changing state', () => {
    const game = createGame();
    const snapshot = JSON.stringify(game);
    expect(applyAction(game, 0, { type: 'move', to: p(2, 5) }).ok).toBe(false);
    expect(applyAction(game, 0, { type: 'move', to: p(-1, 5) }).ok).toBe(false);
    expect(applyAction(game, 1, { type: 'move', to: p(5, 9) }).ok).toBe(false);
    expect(JSON.stringify(game)).toBe(snapshot);
  });
});

describe('walls', () => {
  const board = pawns(p(0, 5), p(5, 10), p(10, 5), p(5, 0));

  it('accepts horizontal and vertical placement and consumes one wall', () => {
    let game = createGame();
    for (const [seat, wall] of [[0, h(2, 2)], [1, v(6, 6)]] as const) {
      const result = applyAction(game, seat, { type: 'wall', wall });
      expect(result.ok).toBe(true);
      if (result.ok) game = result.state;
    }
    expect(game.walls).toHaveLength(2);
    expect(game.pawns.map((x) => x.wallsLeft)).toEqual([9, 9, 10, 10]);
    expect(game.currentSeat).toBe(2);
  });
  it('rejects overlap and crossing but allows end-to-end walls', () => {
    expect(wallError(board, [h(3, 3)], 0, h(3, 3))).toBe('overlap');
    expect(wallError(board, [h(3, 3)], 0, h(3, 4))).toBe('overlap');
    expect(wallError(board, [v(3, 3)], 0, v(2, 3))).toBe('overlap');
    expect(wallError(board, [h(3, 3)], 0, v(3, 3))).toBe('crossing');
    expect(wallError(board, [h(3, 3)], 0, h(3, 5))).toBeNull();
    expect(wallError(board, [v(3, 3)], 0, v(5, 3))).toBeNull();
  });
  it('rejects walls outside the board', () => {
    for (const wall of [h(10, 0), h(0, 10), v(-1, 0), h(1.5, 1)]) {
      expect(wallError(board, [], 0, wall)).toBe('out-of-bounds');
    }
  });
  it('rejects placement with an empty inventory', () => {
    const empty = board.map((x) => ({ ...x, wallsLeft: 0 }));
    expect(wallError(empty, [], 0, h(1, 1))).toBe('no-walls-left');
    expect(hasAnyLegalWall(empty, [], 0)).toBe(false);
  });

  // Walls around the pocket {(0,0),(0,1)}: v(0,1) closes its right side.
  it.each(SEATS)('never traps seat %i, and a rejected wall changes nothing', (trapped) => {
    const list = pawns(p(3, 3), p(3, 4), p(3, 5), p(3, 6)).map((x) =>
      x.seat === trapped ? { ...x, position: p(0, 0) } : x,
    );
    const walls = [{ ...h(0, 0), seat: 1 as Seat }];
    const state: GameState = { ...createGame(), pawns: list, walls, currentSeat: 0 };
    const snapshot = JSON.stringify(state);
    expect(wallError(list, walls, 0, v(0, 1))).toBe('blocks-path');
    expect(applyAction(state, 0, { type: 'wall', wall: v(0, 1) }).ok).toBe(false);
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});

describe('pathfinding', () => {
  it('finds the shortest path and goes around walls', () => {
    expect(pathDistance(p(0, 5), [])).toBe(5);
    expect(pathDistance(p(0, 5), [h(4, 4)])).toBe(7);
    expect(shortestPath(p(0, 5), [])!.at(-1)).toEqual(CENTER);
  });
  it('returns null when unreachable', () => {
    expect(shortestPath(p(0, 0), [h(0, 0), v(0, 1)])).toBeNull();
  });
});

describe('turns and winning', () => {
  it('runs clockwise and wraps around', () => {
    let game = createGame();
    const order: Seat[] = [];
    const script = [p(1, 5), p(5, 9), p(9, 5), p(5, 1), p(0, 5)];
    for (const to of script) {
      order.push(game.currentSeat);
      const result = applyAction(game, game.currentSeat, { type: 'move', to });
      if (!result.ok) throw new Error(result.error);
      game = result.state;
    }
    expect(order).toEqual([0, 1, 2, 3, 0]);
  });
  it('skips a player only when they have no move and no wall', () => {
    // Seat 1: wall to the left, two pawns in a line below, board edge elsewhere.
    const state: GameState = {
      ...createGame(),
      pawns: pawns(p(5, 0), p(0, 10), p(1, 10), p(2, 10)),
      walls: [{ ...v(0, 9), seat: 0 }],
    };
    expect(advanceTurn(state).currentSeat).toBe(1); // can still place a wall

    const noWalls: GameState = {
      ...state,
      pawns: state.pawns.map((x) => (x.seat === 1 ? { ...x, wallsLeft: 0 } : x)),
    };
    const next = advanceTurn(noWalls);
    expect(next.currentSeat).toBe(2);
    expect(next.history).toEqual([{ turn: 2, seat: 1, type: 'skip' }]);
  });
  it('ends the game the moment a pawn reaches the centre', () => {
    const start = createGame();
    const game: GameState = {
      ...start,
      pawns: start.pawns.map((x) => (x.seat === 0 ? { ...x, position: p(4, 5) } : x)),
    };
    const result = applyAction(game, 0, { type: 'move', to: CENTER });
    expect(result.ok && result.state.winner).toBe(0);
    expect(result.ok && result.state.status).toBe('finished');
    if (result.ok) {
      expect(applyAction(result.state, 1, { type: 'move', to: p(5, 9) }).ok).toBe(false);
    }
  });
});

describe('fewer than four players', () => {
  it('creates pawns only for seated players and starts with the lowest seat', () => {
    const game = createGame(1, [3, 1]);
    expect(game.pawns.map((x) => x.seat)).toEqual([1, 3]);
    expect(game.currentSeat).toBe(1);
  });
  it('passes turns clockwise over empty seats', () => {
    let game = createGame(1, [0, 2, 3]);
    const order: Seat[] = [];
    for (const to of [p(1, 5), p(9, 5), p(5, 1), p(0, 5)]) {
      order.push(game.currentSeat);
      const result = applyAction(game, game.currentSeat, { type: 'move', to });
      if (!result.ok) throw new Error(result.error);
      game = result.state;
    }
    expect(order).toEqual([0, 2, 3, 0]);
    const two = createGame(1, [0, 2]);
    const after = applyAction(two, 0, { type: 'move', to: p(1, 5) });
    expect(after.ok && after.state.currentSeat).toBe(2);
  });
  it('only protects routes of the players in the game', () => {
    const game = createGame(1, [0, 2]);
    expect(game.pawns).toHaveLength(2);
    expect(applyAction(game, 0, { type: 'wall', wall: h(3, 3) }).ok).toBe(true);
  });
});

describe('input helpers', () => {
  it('normalises names', () => {
    expect(normalizeName('  Ankit   K ')).toBe('Ankit K');
    expect(normalizeName('   ')).toBeNull();
    expect(normalizeName('x'.repeat(21))).toBeNull();
    expect(normalizeName(42)).toBeNull();
  });
  it('normalises room codes', () => {
    expect(normalizeRoomCode('bull-8k2p')).toBe('BULL-8K2P');
    expect(normalizeRoomCode(' 8k2p ')).toBe('BULL-8K2P');
  });
});

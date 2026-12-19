import type { GameAction, GameState, Seat } from '../types';
import { SEATS, START_POSITIONS, WALLS_PER_PLAYER, inBounds } from './board';
import { isLegalMove } from './movement';
import { advanceTurn } from './turn-manager';
import { WALL_ERROR_MESSAGES, wallError } from './wall-validation';
import { isWinningPosition } from './win-condition';

/** `seats` are the players taking part (2 to 4). Empty seats get no pawn. */
export function createGame(matchId = 1, seats: readonly Seat[] = SEATS): GameState {
  return {
    matchId,
    pawns: [...seats].sort((a, b) => a - b).map((seat) => ({
      seat,
      position: { ...START_POSITIONS[seat] },
      wallsLeft: WALLS_PER_PLAYER,
    })),
    walls: [],
    currentSeat: Math.min(...seats) as Seat,
    turnNumber: 1,
    status: 'playing',
    winner: null,
    history: [],
  };
}

export type ActionResult = { ok: true; state: GameState } | { ok: false; error: string };

/** The only way a game changes. Pure: the input state is left untouched. */
export function applyAction(state: GameState, seat: Seat, action: GameAction): ActionResult {
  if (state.status !== 'playing') return { ok: false, error: 'The game is over.' };
  if (state.currentSeat !== seat) return { ok: false, error: 'It is not your turn.' };
  const turn = state.turnNumber;

  if (action.type === 'move') {
    const to = { row: action.to.row, col: action.to.col };
    if (!inBounds(to) || !isLegalMove(state.pawns, state.walls, seat, to)) {
      return { ok: false, error: 'You cannot move there.' };
    }
    const from = state.pawns.find((p) => p.seat === seat)!.position;
    const next: GameState = {
      ...state,
      pawns: state.pawns.map((p) => (p.seat === seat ? { ...p, position: to } : p)),
      history: [...state.history, { turn, seat, type: 'move', from, to }],
    };
    return {
      ok: true,
      state: isWinningPosition(to) ? { ...next, status: 'finished', winner: seat } : advanceTurn(next),
    };
  }

  const wall = {
    row: action.wall.row,
    col: action.wall.col,
    orientation: action.wall.orientation,
  };
  const problem = wallError(state.pawns, state.walls, seat, wall);
  if (problem) return { ok: false, error: WALL_ERROR_MESSAGES[problem] };
  return {
    ok: true,
    state: advanceTurn({
      ...state,
      walls: [...state.walls, { ...wall, seat }],
      pawns: state.pawns.map((p) => (p.seat === seat ? { ...p, wallsLeft: p.wallsLeft - 1 } : p)),
      history: [...state.history, { turn, seat, type: 'wall', wall }],
    }),
  };
}

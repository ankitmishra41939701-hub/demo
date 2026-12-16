import type { GameState, Seat } from '../types';
import { PLAYER_COUNT } from './board';
import { legalMoves } from './movement';
import { hasAnyLegalWall } from './wall-validation';

export const nextSeat = (seat: Seat): Seat => ((seat + 1) % PLAYER_COUNT) as Seat;

export const canAct = (state: GameState, seat: Seat): boolean =>
  legalMoves(state.pawns, state.walls, seat).length > 0 ||
  hasAnyLegalWall(state.pawns, state.walls, seat);

/** Passes the turn clockwise, skipping only players with no legal action at all. */
export function advanceTurn(state: GameState): GameState {
  let seat = state.currentSeat;
  let turnNumber = state.turnNumber;
  const history = [...state.history];

  for (let i = 0; i < PLAYER_COUNT; i++) {
    seat = nextSeat(seat);
    turnNumber++;
    if (canAct(state, seat)) return { ...state, currentSeat: seat, turnNumber, history };
    history.push({ turn: turnNumber, seat, type: 'skip' });
  }
  // Nobody can act: end the match rather than loop forever.
  return { ...state, status: 'finished', winner: null, turnNumber, history };
}

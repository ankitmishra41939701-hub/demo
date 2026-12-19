import type { GameState, Seat } from '../types';
import { PLAYER_COUNT } from './board';
import { legalMoves } from './movement';
import { hasAnyLegalWall } from './wall-validation';

/** The next seat clockwise, counting all four chairs around the table. */
export const nextSeat = (seat: Seat): Seat => ((seat + 1) % PLAYER_COUNT) as Seat;

export const canAct = (state: GameState, seat: Seat): boolean =>
  legalMoves(state.pawns, state.walls, seat).length > 0 ||
  hasAnyLegalWall(state.pawns, state.walls, seat);

/**
 * Passes the turn clockwise to the next seat that is playing, skipping only
 * players with no legal action at all.
 */
export function advanceTurn(state: GameState): GameState {
  const playing = new Set(state.pawns.map((p) => p.seat));
  let seat = state.currentSeat;
  let turnNumber = state.turnNumber;
  const history = [...state.history];

  for (let i = 0; i < playing.size; i++) {
    do seat = nextSeat(seat);
    while (!playing.has(seat));
    turnNumber++;
    if (canAct(state, seat)) return { ...state, currentSeat: seat, turnNumber, history };
    history.push({ turn: turnNumber, seat, type: 'skip' });
  }
  // Nobody can act: end the match rather than loop forever.
  return { ...state, status: 'finished', winner: null, turnNumber, history };
}

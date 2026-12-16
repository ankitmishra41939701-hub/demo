import type { PlayerView, RoomView, Seat } from '@bullseye/shared';
import { DoorOpen, Eye, RotateCcw, Sparkle, Star } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { SEAT_STYLE } from '../../utils/players';
import { playCelebration } from '../../utils/sound';
import { LeaveButton } from '../ui/LeaveButton';
import { MuteButton } from '../ui/MuteButton';
import { Token } from '../ui/Token';
import { Confetti } from './Confetti';

const SPARKLES = [
  [8, 14], [22, 72], [14, 45], [84, 18], [92, 55], [76, 80], [35, 8], [64, 90], [50, 4], [5, 85],
] as const;

/** Matches already announced in this tab, so sound plays once per win. */
const announced = new Set<string>();

export function Celebration({ room, winner, mySeat, isHost, onPlayAgain, onLobby, onClose }: {
  room: RoomView;
  winner: PlayerView;
  mySeat: Seat;
  isHost: boolean;
  onPlayAgain: () => void;
  onLobby: () => void;
  onClose: () => void;
}) {
  const won = winner.seat === mySeat;
  const key = `${room.code}-${room.game!.matchId}`;
  const card = useRef<HTMLDivElement>(null);
  const { color, label } = SEAT_STYLE[winner.seat];
  const everyoneHere = room.players.every((p) => p.connected);

  useEffect(() => {
    card.current?.focus();
    if (announced.has(key)) return;
    announced.add(key);
    playCelebration(won);
  }, [key, won]);

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-ink/85 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="victory-title" data-testid="celebration">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="rays absolute top-1/2 left-1/2 -mt-[100vmax] -ml-[100vmax] size-[200vmax]" />
        {SPARKLES.map(([x, y], i) => {
          const Icon = i % 2 ? Star : Sparkle;
          return (
            <Icon key={i} className="sparkle absolute fill-gold text-gold" size={18 + (i % 3) * 10} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${(i % 5) * 0.3}s` }} />
          );
        })}
      </div>
      <Confetti />

      <div className="relative z-[55] flex min-h-full items-center justify-center p-4">
        <div ref={card} tabIndex={-1} className="victory-card panel w-full max-w-md p-6 text-center outline-none" style={{ borderColor: color }}>
          <div className="glow mx-auto mb-3 grid size-28 place-items-center rounded-full border-[10px] border-double border-gold bg-ink">
            <Token seat={winner.seat} size={64} />
          </div>
          <h2 id="victory-title" className="font-display text-3xl leading-tight font-extrabold text-balance break-words text-gold sm:text-4xl">
            🎉 {winner.name} wins! 🎉
          </h2>
          <p className="mt-1 text-sm font-semibold" style={{ color }}>
            Player {winner.seat + 1}, {label}
          </p>
          <p className="mt-3 text-lg" data-testid="result-message">
            {won ? 'Congratulations, you hit the bullseye!' : 'Better luck next time!'}
          </p>

          <div className="mt-6 grid gap-2">
            {isHost ? (
              <>
                <button type="button" className="btn-primary" onClick={onPlayAgain} disabled={!everyoneHere}>
                  <RotateCcw size={18} /> Play again
                </button>
                <button type="button" className="btn-secondary" onClick={onLobby}>
                  <DoorOpen size={18} /> Return to lobby
                </button>
              </>
            ) : (
              <p className="rounded-xl bg-raised p-3 text-sm text-mist">
                Waiting for the host to start a rematch or return to the lobby.
              </p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-1">
              <button type="button" className="btn-ghost" onClick={onClose}>
                <Eye size={18} /> View board
              </button>
              <MuteButton />
              <LeaveButton label="Leave room" warning="Press again to leave" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

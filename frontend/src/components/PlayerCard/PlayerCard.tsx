import { WALLS_PER_PLAYER, pathDistance, type GameState, type PlayerView } from '@bullseye/shared';
import { Crown, WifiOff } from 'lucide-react';
import { SEAT_STYLE } from '../../utils/players';
import { Token } from '../ui/Token';

/** A compact chip on phones, a full card on wide screens. */
export function PlayerCard({ player, game, isMe }: {
  player: PlayerView;
  game: GameState;
  isMe: boolean;
}) {
  const pawn = game.pawns.find((p) => p.seat === player.seat)!;
  const active = game.status === 'playing' && game.currentSeat === player.seat;
  const distance = pathDistance(pawn.position, game.walls);
  const { color } = SEAT_STYLE[player.seat];

  return (
    <div
      className={`panel relative flex min-w-0 flex-col items-center gap-0.5 rounded-xl p-1.5 text-center transition lg:flex-row lg:gap-3 lg:rounded-2xl lg:p-3 lg:text-left ${isMe ? 'bg-raised' : ''}`}
      style={active ? { borderColor: color, boxShadow: `0 0 0 2px ${color}, 0 8px 30px ${color}33` } : undefined}
      aria-current={active ? 'true' : undefined}
      data-testid={`player-card-${player.seat}`}
    >
      <Token seat={player.seat} size={28} />
      <div className="w-full min-w-0 lg:flex-1">
        <p className="flex items-center justify-center gap-1 text-xs font-semibold lg:justify-start lg:text-base">
          <span className="truncate">{player.name}</span>
          {player.isHost && <Crown size={12} className="shrink-0 text-gold" aria-label="Host" />}
          {isMe && <span className="hidden shrink-0 text-xs text-mist lg:inline">(you)</span>}
        </p>
        {player.connected ? (
          <p className="truncate text-[11px] text-mist lg:text-xs">
            {distance} {distance === 1 ? 'step' : 'steps'}<span className="hidden lg:inline"> to centre</span>
          </p>
        ) : (
          <p className="flex items-center justify-center gap-1 text-[11px] font-semibold text-red-300 lg:justify-start lg:text-xs">
            <WifiOff size={11} /> Offline
          </p>
        )}
        <div className="mt-0.5 flex items-center justify-center gap-1 lg:justify-start" title={`${pawn.wallsLeft} walls left`}>
          <div className="hidden gap-0.5 lg:flex" aria-hidden="true">
            {Array.from({ length: WALLS_PER_PLAYER }, (_, i) => (
              <span key={i} className="h-3 w-1 rounded-full" style={{ background: i < pawn.wallsLeft ? color : '#333856' }} />
            ))}
          </div>
          <span className="h-1.5 w-4 rounded-full lg:hidden" style={{ background: color }} aria-hidden="true" />
          <span className="text-[11px] text-mist lg:text-xs" data-testid={`walls-left-${player.seat}`}>
            {pawn.wallsLeft}
            <span className="sr-only"> walls left</span>
          </span>
        </div>
      </div>
    </div>
  );
}

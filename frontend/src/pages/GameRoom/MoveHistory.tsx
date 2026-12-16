import type { GameState, MoveRecord, Seat } from '@bullseye/shared';
import { SEAT_STYLE } from '../../utils/players';

const square = (row: number, col: number) => `row ${row + 1}, col ${col + 1}`;

function describe(record: MoveRecord): string {
  if (record.type === 'skip') return 'was skipped';
  if (record.type === 'move') return `moved to ${square(record.to.row, record.to.col)}`;
  return `placed a ${record.wall.orientation} wall`;
}

export function MoveHistory({ game, names }: { game: GameState; names: Partial<Record<Seat, string>> }) {
  return (
    <details className="panel p-3" open>
      <summary className="cursor-pointer font-display font-bold">Move history ({game.history.length})</summary>
      {game.history.length === 0 ? (
        <p className="mt-2 text-sm text-mist">No moves yet.</p>
      ) : (
        <ol className="mt-2 max-h-48 lg:max-h-64 space-y-1 overflow-y-auto text-sm" reversed>
          {[...game.history].reverse().map((record) => (
            <li key={record.turn} className="flex gap-2">
              <span className="w-7 shrink-0 text-right text-mist">{record.turn}</span>
              <span>
                <b style={{ color: SEAT_STYLE[record.seat].color }}>{names[record.seat]}</b> {describe(record)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

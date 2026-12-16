import type { Position, Seat, Wall } from '@bullseye/shared';
import { BoardSurface } from '../../components/Board/BoardSurface';
import { cellCenter, wallRect } from '../../components/Board/geometry';
import { TokenShape } from '../../components/ui/Token';

export interface Diagram {
  cells: number;
  target: Position;
  pawns: [Seat, number, number][];
  dots?: [number, number][];
  walls?: Wall[];
  label: string;
}

export function MiniBoard({ cells, target, pawns, dots = [], walls = [], label }: Diagram) {
  return (
    <BoardSurface cells={cells} goal={target} className="mx-auto w-full max-w-64" role="img" aria-label={label}>
      {walls.map((wall) => (
        <rect key={`${wall.row}-${wall.col}-${wall.orientation}`} {...wallRect(wall)} rx={8} fill="#f6ead0" />
      ))}
      {dots.map(([row, col]) => {
        const { x, y } = cellCenter({ row, col });
        return <circle key={`${row}-${col}`} cx={x} cy={y} r={18} fill="#3ddc97" />;
      })}
      {pawns.map(([seat, row, col]) => {
        const { x, y } = cellCenter({ row, col });
        return (
          <g key={seat} transform={`translate(${x} ${y})`}>
            <TokenShape seat={seat} />
          </g>
        );
      })}
    </BoardSurface>
  );
}

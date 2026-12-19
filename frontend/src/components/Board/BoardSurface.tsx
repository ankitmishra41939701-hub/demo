import type { Position } from '@bullseye/shared';
import type { ReactNode, Ref, SVGProps } from 'react';
import { CELL, PAD, PITCH, boardExtent, cellCenter } from './geometry';

/** The empty grid with its target, shared by the game and the instructions. */
export function BoardSurface({ cells, goal, children, ...props }: {
  cells: number;
  goal: Position;
  children?: ReactNode;
  ref?: Ref<SVGSVGElement>;
} & SVGProps<SVGSVGElement>) {
  const extent = boardExtent(cells);
  const center = cellCenter(goal);
  return (
    <svg viewBox={`${-PAD} ${-PAD} ${extent + PAD * 2} ${extent + PAD * 2}`} {...props}>
      <rect x={-PAD} y={-PAD} width={extent + PAD * 2} height={extent + PAD * 2} rx={32} fill="#1d2033" />
      {Array.from({ length: cells * cells }, (_, i) => (
        <rect
          key={i}
          x={(i % cells) * PITCH}
          y={Math.floor(i / cells) * PITCH}
          width={CELL}
          height={CELL}
          rx={14}
          fill={(Math.floor(i / cells) + (i % cells)) % 2 ? '#2c3150' : '#31375a'}
        />
      ))}
      <g transform={`translate(${center.x} ${center.y})`}>
        <circle r={47} fill="#ffd34d" />
        <circle r={34} fill="#1d2033" />
        <circle r={22} fill="#ffd34d" />
        <circle r={9} fill="#1d2033" />
      </g>
      {children}
    </svg>
  );
}

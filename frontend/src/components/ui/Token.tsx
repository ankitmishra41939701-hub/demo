import type { Seat } from '@bullseye/shared';
import { SEAT_STYLE } from '../../utils/players';

/** The pawn shape and number, centred on (0,0) with radius about 40. */
export function TokenShape({ seat }: { seat: Seat }) {
  const { color, shape } = SEAT_STYLE[seat];
  const style = { fill: color, stroke: '#11131f', strokeWidth: 6, strokeLinejoin: 'round' as const };
  return (
    <>
      {shape === 'circle' && <circle r={38} {...style} />}
      {shape === 'triangle' && <path d="M0 -43 L43 33 L-43 33 Z" {...style} />}
      {shape === 'square' && <rect x={-35} y={-35} width={70} height={70} rx={10} {...style} />}
      {shape === 'diamond' && <path d="M0 -45 L45 0 L0 45 L-45 0 Z" {...style} />}
      <text
        y={shape === 'triangle' ? 12 : 2}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={38}
        fontWeight={800}
        fill="#11131f"
      >
        {seat + 1}
      </text>
    </>
  );
}

export function Token({ seat, size = 36 }: { seat: Seat; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true" className="shrink-0">
      <TokenShape seat={seat} />
    </svg>
  );
}

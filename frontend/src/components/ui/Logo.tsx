export function Logo({ size = 96 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-60 -60 120 120" aria-hidden="true">
      <circle r={44} fill="#ffd34d" />
      <circle r={32} fill="#11131f" />
      <circle r={20} fill="#ffd34d" />
      <circle r={8} fill="#11131f" />
      <circle cy={-50} r={9} fill="#3ddc97" />
      <path d="M50 -10 L60 8 L40 8 Z" fill="#ff6b6b" />
      <rect x={-8} y={42} width={16} height={16} rx={3} fill="#5aa9ff" />
      <path d="M-50 -10 L-40 0 L-50 10 L-60 0 Z" fill="#ffc23d" />
    </svg>
  );
}

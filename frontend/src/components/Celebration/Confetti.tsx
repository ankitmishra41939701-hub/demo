import { useEffect, useRef } from 'react';

const COLORS = ['#3ddc97', '#ff6b6b', '#5aa9ff', '#ffc23d', '#ffd34d', '#f78fe0', '#ffffff'];

export function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const resize = () => {
      canvas.width = innerWidth;
      canvas.height = innerHeight;
    };
    resize();
    addEventListener('resize', resize);

    const pieces = Array.from({ length: Math.min(220, Math.floor(innerWidth / 4)) }, (_, i) => ({
      x: Math.random(),
      y: -Math.random() * 1.2,
      size: 6 + Math.random() * 8,
      speed: 0.12 + Math.random() * 0.22,
      sway: Math.random() * Math.PI * 2,
      spin: 2 + Math.random() * 6,
      color: COLORS[i % COLORS.length]!,
    }));

    let frame = 0;
    let previous = performance.now();
    const draw = (now: number) => {
      const elapsed = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      context.clearRect(0, 0, canvas.width, canvas.height);
      for (const piece of pieces) {
        piece.y += piece.speed * elapsed;
        piece.sway += piece.spin * elapsed;
        if (piece.y > 1.05) piece.y = -0.05;
        context.save();
        context.translate(piece.x * canvas.width + Math.sin(piece.sway / 2) * 20, piece.y * canvas.height);
        context.rotate(piece.sway / 3);
        context.fillStyle = piece.color;
        context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, (piece.size / 2) * Math.cos(piece.sway));
        context.restore();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-50" aria-hidden="true" />;
}

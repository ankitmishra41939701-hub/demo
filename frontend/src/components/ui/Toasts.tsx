import { useGameStore } from '../../store/useGameStore';

export function Toasts() {
  const toasts = useGameStore((s) => s.toasts);
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-[max(3.5rem,env(safe-area-inset-top))] lg:top-auto lg:bottom-4 z-[60] flex flex-col items-center gap-2 px-4"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`rounded-xl px-4 py-2 text-sm font-semibold shadow-lg ${
            toast.tone === 'error' ? 'bg-red-500 text-white' : 'bg-chalk text-ink'
          }`}
        >
          {toast.text}
        </div>
      ))}
    </div>
  );
}

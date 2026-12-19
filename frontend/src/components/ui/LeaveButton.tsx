import { LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { leaveRoom } from '../../sockets/connection';

/** Asks for a second press before leaving. */
export function LeaveButton({ label, warning, className = 'btn-ghost' }: {
  label: string;
  warning: string;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      className={armed ? 'btn bg-red-500/90 text-white' : className}
      onClick={() => (armed ? void leaveRoom() : setArmed(true))}
    >
      <LogOut size={18} />
      {armed ? warning : label}
    </button>
  );
}

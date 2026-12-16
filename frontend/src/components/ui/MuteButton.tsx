import { Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { isMuted, setMuted } from '../../utils/sound';

export function MuteButton() {
  const [muted, update] = useState(isMuted);
  return (
    <button
      type="button"
      className="btn-ghost px-3"
      aria-pressed={muted}
      aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
      onClick={() => {
        setMuted(!muted);
        update(!muted);
      }}
    >
      {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
    </button>
  );
}

import { useEffect, useState } from 'react';
import { Toasts } from './components/ui/Toasts';
import { GameLobby } from './pages/GameLobby/GameLobby';
import { GameRoom } from './pages/GameRoom/GameRoom';
import { Home } from './pages/Home/Home';
import { HowToPlay } from './pages/HowToPlay/HowToPlay';
import { useGameStore } from './store/useGameStore';
import { unlockAudio } from './utils/sound';

export function App() {
  const { room, session, connected, restoring } = useGameStore();
  const [showRules, setShowRules] = useState(false);
  const openRules = () => setShowRules(true);

  useEffect(() => {
    addEventListener('pointerdown', unlockAudio, { once: true });
    return () => removeEventListener('pointerdown', unlockAudio);
  }, []);

  let page;
  if (!room || !session) page = <Home onHowToPlay={openRules} />;
  else if (!room.game) page = <GameLobby room={room} session={session} onHowToPlay={openRules} />;
  else page = <GameRoom room={room} session={session} onHowToPlay={openRules} />;

  return (
    <>
      <Toasts />
      {session && (!connected || restoring) && (
        <p className="sticky top-0 z-30 bg-red-500 px-4 py-2 text-center text-sm font-semibold" role="alert">
          Connection lost. Reconnecting…
        </p>
      )}
      {/* The page stays mounted underneath so no game UI state is lost. */}
      <div hidden={showRules}>{page}</div>
      {showRules && <HowToPlay onBack={() => setShowRules(false)} />}
    </>
  );
}

import type { RoomView, Session } from '@bullseye/shared';
import { create } from 'zustand';

export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'error';
}

interface GameStore {
  connected: boolean;
  /** True while a saved seat is being reclaimed after a refresh or a dropped line. */
  restoring: boolean;
  session: Session | null;
  room: RoomView | null;
  toasts: Toast[];
  enter: (session: Session, room: RoomView) => void;
  applyRoom: (room: RoomView) => void;
  exit: () => void;
  toast: (text: string, tone?: Toast['tone']) => void;
}

let toastId = 0;

export const useGameStore = create<GameStore>((set) => ({
  connected: false,
  restoring: false,
  session: null,
  room: null,
  toasts: [],
  enter: (session, room) => set({ session, room, restoring: false }),
  applyRoom: (room) =>
    set((state) => {
      const current = state.room;
      if (!state.session || room.code !== state.session.roomCode) return state;
      // Ignore anything older than what is already on screen.
      return current && room.version < current.version ? state : { room };
    }),
  exit: () => set({ session: null, room: null, restoring: false }),
  toast: (text, tone = 'info') => {
    const id = ++toastId;
    set((state) => ({ toasts: [...state.toasts.filter((t) => t.text !== text), { id, text, tone }].slice(-3) }));
    setTimeout(() => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })), 3500);
  },
}));

// Hooks React sobre o gameClient + utilitários de exibição.
// Arquivo compartilhado entre ito-web e ito-app — mantenha os dois iguais.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { gameClient } from './gameClient';
import type { GameAction, RoomView, SeatView, TimerView } from './protocol';
import { getPlayerAvatar } from '../utils/avatarService';

/** Estado atual da sala (re-renderiza a cada STATE do servidor). */
export function useGameRoom() {
  const room = useSyncExternalStore(
    (l) => gameClient.subscribe(l),
    () => gameClient.room,
  );
  const status = useSyncExternalStore(
    (l) => gameClient.subscribe(l),
    () => gameClient.status,
  );
  return { room, status, client: gameClient };
}

/** Props comuns a todas as telas de jogo. */
export interface GameScreenProps<V> {
  room: RoomView;
  view: V;
  /** envia uma ação de jogo ao servidor */
  send: (action: GameAction) => void;
  /** sair da partida (volta para a home) */
  onExit: () => void;
  /** líder: encerrar a partida (volta ao lobby online / à escolha de temas no local) */
  onEndGame: () => void;
  isMuted: boolean;
  toggleMute: () => void;
}

export const seatById = (room: RoomView, id: string | null | undefined): SeatView | undefined =>
  id ? room.seats.find((s) => s.id === id) : undefined;

export const seatName = (room: RoomView, id: string | null | undefined) => seatById(room, id)?.name ?? 'Jogador';

export const seatAvatar = (room: RoomView, id: string | null | undefined) => {
  const s = seatById(room, id);
  return s?.avatar || getPlayerAvatar(s?.name ?? 'Jogador');
};

/** Segundos restantes de um cronômetro do servidor (atualiza sozinho). */
export function useCountdown(timer: TimerView | null | undefined): { seconds: number; running: boolean } {
  const [now, setNow] = useState(() => Date.now());
  const running = !!timer?.endsAt;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running, timer?.endsAt]);
  if (!timer) return { seconds: 0, running: false };
  const ms = timer.endsAt ? Math.max(0, timer.endsAt - now) : timer.remainingMs;
  return { seconds: Math.ceil(ms / 1000), running: running && ms > 0 };
}

/** Executa `fn` quando `value` muda (ignora o primeiro render). Útil para sons/vibração. */
export function useOnChange<T>(value: T, fn: (next: T, prev: T) => void) {
  const prev = useRef(value);
  useEffect(() => {
    if (prev.current !== value) {
      const p = prev.current;
      prev.current = value;
      fn(value, p);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
}

export const formatTime = (secs: number) =>
  `${Math.floor(secs / 60).toString().padStart(2, '0')}:${(secs % 60).toString().padStart(2, '0')}`;

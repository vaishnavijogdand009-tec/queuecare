import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { API_URL } from './config';

let socket: Socket | null = null;

export function connectSocket(token: string) {
  disconnectSocket();
  socket = io(API_URL, {
    auth: { token },
    transports: ['websocket'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
  });
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
}

export const getSocket = () => socket;

// Subscribes to one socket event for the lifetime of a component. If the socket is created
// later (for example right after login), the subscription is retried shortly after.
export function useSocketEvent<T = unknown>(event: string, handler: (payload: T) => void) {
  const saved = useRef(handler);
  saved.current = handler;
  useEffect(() => {
    let attached: Socket | null = null;
    const listener = (payload: T) => saved.current(payload);
    const attach = () => {
      if (socket && socket !== attached) {
        attached?.off(event, listener);
        attached = socket;
        attached.on(event, listener);
      }
    };
    attach();
    const timer = setInterval(attach, 1500);
    return () => {
      clearInterval(timer);
      attached?.off(event, listener);
    };
  }, [event]);
}

// Calls `onReconnect` every time the socket (re)connects, so screens can refetch authoritative state.
export function useSocketReconnect(onReconnect: () => void) {
  useSocketEvent('connect', onReconnect);
}

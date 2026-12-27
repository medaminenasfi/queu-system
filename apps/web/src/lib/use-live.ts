'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { api, ApiError } from './api';

const POLL_MS = 10_000;

interface Options<T> {
  /** Returns the full state: loaded at the start and after every reconnection. */
  path: string;
  room: string;
  initial?: T;
  /** Where to connect without an account. Left out: connects as the logged-in user. */
  url?: string;
  /** Applies one live event. Defined outside the component, so it never changes. */
  apply: (current: T | undefined, event: string, payload: unknown) => T | undefined;
  /** For effects such as a sound. */
  onEvent?: (event: string) => void;
}

/**
 * State that follows the server. Live events when possible, a request every 10 seconds while the
 * live connection is down, and a fresh copy when the page becomes visible again.
 */
export function useLive<T>({ path, room, initial, url, apply, onEvent }: Options<T>) {
  const [state, setState] = useState<{ path: string; data?: T; error?: ApiError }>({
    path,
    data: initial,
  });
  const [online, setOnline] = useState(true);
  const version = useRef(0);
  const listener = useRef(onEvent);
  useEffect(() => {
    listener.current = onEvent;
  });

  const refresh = useCallback(async () => {
    const mine = ++version.current;
    try {
      const data = await api<T>(path);
      // Something newer arrived in the meantime
      if (mine === version.current) setState({ path, data });
    } catch (error) {
      if (mine !== version.current) return;
      setState((current) => ({
        path,
        data: current.path === path ? current.data : undefined,
        error: error as ApiError,
      }));
    }
  }, [path]);

  useEffect(() => {
    let socket: Socket | undefined;
    let stopped = false;
    let starting = false;
    const credentials = () => api<{ token: string; url: string }>('/realtime/token');

    const start = async () => {
      if (socket || starting) return;
      starting = true;
      try {
        const [{ io }, address] = await Promise.all([
          import('socket.io-client'),
          url ?? credentials().then((found) => found.url),
        ]);
        if (stopped) return;
        socket = io(address, {
          transports: ['websocket'],
          // A new short token for every connection
          auth: url
            ? {}
            : (send) =>
                void credentials().then(
                  ({ token }) => send({ token }),
                  () => send({}),
                ),
        });
      } catch {
        return; // offline: the next check tries again
      } finally {
        starting = false;
      }
      socket.on('connect', async () => {
        const answer = (await socket!
          .timeout(5000)
          .emitWithAck('subscribe', { room })
          .catch(() => null)) as { ok: boolean } | null;
        if (stopped) return;
        if (answer?.ok) {
          setOnline(true);
          void refresh(); // whatever happened while disconnected
        } else {
          socket!.disconnect();
        }
      });
      socket.on('disconnect', () => !stopped && setOnline(false));
      socket.on('connect_error', () => !stopped && setOnline(false));
      socket.onAny((event: string, payload: unknown) => {
        version.current += 1;
        listener.current?.(event);
        setState((current) => ({
          path,
          data: apply(current.path === path ? current.data : undefined, event, payload),
        }));
      });
    };

    const check = () => {
      if (socket?.connected) return;
      void refresh();
      if (!socket) void start();
      else if (!socket.active) socket.connect(); // closed by the server: it won't retry alone
    };
    const wake = () => {
      if (document.visibilityState !== 'visible') return;
      if (socket?.connected) void refresh();
      else check();
    };

    void refresh();
    void start();
    const timer = setInterval(check, POLL_MS);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      socket?.disconnect();
    };
  }, [path, room, url, apply, refresh]);

  const fresh = state.path === path ? state : { path };
  return { data: fresh.data, error: fresh.error, online, refresh };
}

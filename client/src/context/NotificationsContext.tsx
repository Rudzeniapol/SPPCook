import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api, getToken } from '../api/client';
import type { AppNotification, ServerEvent } from '../api/types';
import { useAuth } from './useAuth';
import { useToast } from './useToast';

interface NotificationsContextValue {
  items: AppNotification[];
  unreadCount: number;
  connected: boolean;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export const NotificationsContext = createContext<NotificationsContextValue | null>(null);

function backoffDelay(attempt: number): number {
  return Math.min(1000 * 2 ** attempt, 30_000);
}

function socketUrl(token: string): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [connected, setConnected] = useState(false);

  const socketRef = useRef<WebSocket | null>(null);
  const retryRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!user) {
      setItems([]);
      setUnreadCount(0);
      setConnected(false);
      return;
    }

    let closed = false;

    async function loadHistory() {
      try {
        const list = await api.notifications();
        if (closed) return;
        setItems(list.items);
        setUnreadCount(list.unreadCount);
      } catch {
      }
    }

    function connect() {
      const token = getToken();
      if (closed || !token) return;

      const socket = new WebSocket(socketUrl(token));
      socketRef.current = socket;

      socket.onopen = () => {
        if (closed) return;
        retryRef.current = 0;
        setConnected(true);
      };

      socket.onmessage = (event) => {
        let message: ServerEvent;
        try {
          message = JSON.parse(event.data as string) as ServerEvent;
        } catch {
          return;
        }

        if (message.type === 'notification') {
          const incoming = message.payload;
          setItems((current) =>
            current.some((item) => item.id === incoming.id)
              ? current
              : [incoming, ...current].slice(0, 50),
          );
        } else if (message.type === 'unread' || message.type === 'connected') {
          setUnreadCount(message.unreadCount);
        }
      };

      socket.onclose = () => {
        setConnected(false);
        socketRef.current = null;
        if (closed) return;
        const delay = backoffDelay(retryRef.current++);
        timerRef.current = setTimeout(connect, delay);
      };

      socket.onerror = () => socket.close();
    }

    void loadHistory();
    connect();

    return () => {
      closed = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
      socketRef.current?.close();
      socketRef.current = null;
      setConnected(false);
    };
  }, [user]);

  const markRead = useCallback(
    async (id: string) => {
      setItems((current) =>
        current.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
      );
      try {
        const { unreadCount: next } = await api.readNotification(id);
        setUnreadCount(next);
      } catch {
        setItems((current) =>
          current.map((item) => (item.id === id ? { ...item, isRead: false } : item)),
        );
        toast.show('Не удалось отметить уведомление прочитанным');
      }
    },
    [toast],
  );

  const markAllRead = useCallback(async () => {
    const unreadIds = new Set(items.filter((item) => !item.isRead).map((item) => item.id));
    const countBefore = unreadCount;
    setItems((current) => current.map((item) => ({ ...item, isRead: true })));
    setUnreadCount(0);
    try {
      await api.readAllNotifications();
    } catch {
      setItems((current) =>
        current.map((item) => (unreadIds.has(item.id) ? { ...item, isRead: false } : item)),
      );
      setUnreadCount(countBefore);
      toast.show('Не удалось отметить уведомления прочитанными');
    }
  }, [items, unreadCount, toast]);

  const remove = useCallback(
    async (id: string) => {
      const index = items.findIndex((item) => item.id === id);
      const removed = index >= 0 ? items[index] : null;
      setItems((current) => current.filter((item) => item.id !== id));
      try {
        const { unreadCount: next } = await api.deleteNotification(id);
        setUnreadCount(next);
      } catch {
        if (removed) {
          setItems((current) =>
            current.some((item) => item.id === id)
              ? current
              : [...current.slice(0, index), removed, ...current.slice(index)],
          );
        }
        toast.show('Не удалось удалить уведомление');
      }
    },
    [items, toast],
  );

  const value = useMemo(
    () => ({ items, unreadCount, connected, markRead, markAllRead, remove }),
    [items, unreadCount, connected, markRead, markAllRead, remove],
  );

  return (
    <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
  );
}

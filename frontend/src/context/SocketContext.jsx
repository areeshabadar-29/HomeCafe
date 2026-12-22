import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import useAuth from '../hooks/useAuth';
import { getAccessToken, subscribeAccessToken } from '../api/client';
import chatApi from '../api/chat.api';

const SocketContext = createContext({
  socket: null,
  connected: false,
  unreadChatCount: 0,
  unreadByOrder: {},
  refreshUnread: () => {},
});

function isSocketDisabled() {
  const explicit = String(import.meta.env.VITE_SOCKET_URL || '').trim().toLowerCase();
  if (explicit === 'none' || explicit === 'false' || explicit === 'off') return true;
  if (!explicit) {
    const apiBase = String(import.meta.env.VITE_API_BASE_URL || '').trim().toLowerCase();
    // Vercel serverless functions do not hold persistent WebSockets; fall back cleanly to polling
    if (apiBase.includes('.vercel.app')) return true;
  }
  return false;
}

function resolveSocketUrl() {
  const explicit = import.meta.env.VITE_SOCKET_URL;
  if (explicit) return explicit;
  const apiBase = import.meta.env.VITE_API_BASE_URL || '/api';
  if (/^https?:\/\//i.test(apiBase)) {
    return apiBase.replace(/\/api\/?$/, '');
  }
  return undefined; // same-origin (proxied by Vite /socket.io in dev)
}

function SocketProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const [token, setToken] = useState(() => getAccessToken());
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [unreadByOrder, setUnreadByOrder] = useState({});
  const socketRef = useRef(null);

  useEffect(() => {
    return subscribeAccessToken((nextToken) => {
      setToken(nextToken || null);
    });
  }, []);

  const refreshUnread = useCallback(async () => {
    if (!isAuthenticated) {
      setUnreadChatCount(0);
      setUnreadByOrder({});
      return;
    }
    try {
      const summary = await chatApi.getUnreadSummary();
      setUnreadChatCount(summary.totalUnread || 0);
      setUnreadByOrder(summary.byOrder || {});
    } catch {
      // Non-fatal
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshUnread();
  }, [refreshUnread]);

  useEffect(() => {
    if (!isAuthenticated || !token || isSocketDisabled()) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocket(null);
      setConnected(false);
      return undefined;
    }

    const url = resolveSocketUrl();
    const s = io(url, {
      auth: { token },
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
    });

    socketRef.current = s;
    setSocket(s);

    s.on('connect', () => {
      setConnected(true);
      refreshUnread();
    });

    s.on('disconnect', () => {
      setConnected(false);
    });

    s.on('chat:unread', (payload) => {
      if (payload?.message?.senderId === user?.id) return;
      refreshUnread();
    });

    s.on('chat:read', () => {
      refreshUnread();
    });

    return () => {
      s.disconnect();
      if (socketRef.current === s) {
        socketRef.current = null;
      }
      setConnected(false);
    };
  }, [isAuthenticated, token, user?.id, refreshUnread]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        unreadChatCount,
        unreadByOrder,
        refreshUnread,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

function useSocket() {
  return useContext(SocketContext);
}

export { SocketContext, SocketProvider, useSocket };

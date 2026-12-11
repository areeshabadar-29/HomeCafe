import { useState, useEffect, useCallback, useRef } from 'react';
import chatApi from '../../api/chat.api';
import useAuth from '../../hooks/useAuth';
import { useSocket } from '../../context/SocketContext.jsx';

function formatMessageTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getTabLabel(conv, currentUserRole) {
  if (conv.type === 'CUSTOMER_OWNER') {
    return currentUserRole === 'CAFE_OWNER' ? `Customer (${conv.otherPartyName})` : `Kitchen (${conv.otherPartyName})`;
  }
  if (conv.type === 'CUSTOMER_DRIVER') {
    return currentUserRole === 'DRIVER' ? `Customer (${conv.otherPartyName})` : `Driver (${conv.otherPartyName})`;
  }
  return conv.otherPartyName || 'Chat';
}

function OrderChatPanel({ orderId, defaultType, title = 'Order chat', onClose }) {
  const { user } = useAuth();
  const { socket, connected, refreshUnread } = useSocket();

  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const listEndRef = useRef(null);

  const loadConversations = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    setError('');
    try {
      const list = await chatApi.listOrderConversations(orderId);
      setConversations(list);
      setActiveConvId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        if (defaultType) {
          const preferred = list.find((c) => c.type === defaultType);
          if (preferred) return preferred.id;
        }
        return list[0]?.id || null;
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not open order chat.');
    } finally {
      setLoading(false);
    }
  }, [orderId, defaultType]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const markRead = useCallback(
    async (convId) => {
      if (!convId) return;
      try {
        await chatApi.markConversationRead(convId);
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
        );
        refreshUnread();
      } catch {
        // Non-fatal
      }
    },
    [refreshUnread]
  );

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return undefined;
    }

    let cancelled = false;
    chatApi
      .listMessages(activeConvId)
      .then((loaded) => {
        if (cancelled) return;
        setMessages(loaded);
        markRead(activeConvId);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Could not load messages.');
        }
      });

    if (socket) {
      socket.emit('chat:join', { conversationId: activeConvId });
    }

    return () => {
      cancelled = true;
      if (socket) {
        socket.emit('chat:leave', { conversationId: activeConvId });
      }
    };
  }, [activeConvId, socket, markRead]);

  useEffect(() => {
    if (!socket || !activeConvId) return undefined;

    function handleIncoming(payload) {
      if (payload?.conversationId !== activeConvId || !payload.message) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === payload.message.id)) return prev;
        return [...prev, payload.message];
      });
      if (payload.message.senderId !== user?.id) {
        markRead(activeConvId);
      }
    }

    function handleReadEvent(payload) {
      if (payload?.conversationId !== activeConvId) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.senderId === user?.id && !m.readAt
            ? { ...m, readAt: payload.readAt || new Date().toISOString() }
            : m
        )
      );
    }

    socket.on('chat:message', handleIncoming);
    socket.on('chat:read', handleReadEvent);
    return () => {
      socket.off('chat:message', handleIncoming);
      socket.off('chat:read', handleReadEvent);
    };
  }, [socket, activeConvId, user?.id, markRead]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  async function handleSend(e) {
    e.preventDefault();
    const content = draft.trim();
    if (!content || !activeConvId || sending) return;

    setSending(true);
    setError('');
    try {
      let savedMessage = null;
      if (socket && connected) {
        savedMessage = await new Promise((resolve, reject) => {
          socket.emit('chat:send', { conversationId: activeConvId, content }, (ack) => {
            if (ack?.ok && ack.message) {
              resolve(ack.message);
            } else {
              reject(new Error(ack?.error || 'Could not send message'));
            }
          });
        });
      } else {
        savedMessage = await chatApi.sendMessage(activeConvId, content);
      }

      if (savedMessage) {
        setMessages((prev) =>
          prev.some((m) => m.id === savedMessage.id) ? prev : [...prev, savedMessage]
        );
      }
      setDraft('');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Could not send message.');
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="chat-panel" aria-label={title}>
      <div className="chat-panel__head">
        <div>
          <h3 style={{ margin: 0 }}>{title}</h3>
          <small className="cafe-card__meta">
            {connected ? 'Live connection active' : 'Standard mode'}
          </small>
        </div>
        {onClose && (
          <button
            type="button"
            className="button--secondary btn-compact"
            onClick={onClose}
            aria-label="Close chat"
          >
            Close
          </button>
        )}
      </div>

      {conversations.length > 1 && (
        <div className="segmented-tabs" role="tablist" style={{ marginTop: '8px' }}>
          {conversations.map((conv) => (
            <button
              key={conv.id}
              type="button"
              role="tab"
              aria-selected={activeConvId === conv.id}
              className={`segmented-tab ${
                activeConvId === conv.id ? 'segmented-tab--active' : ''
              }`}
              onClick={() => setActiveConvId(conv.id)}
            >
              {getTabLabel(conv, user?.role)}
              {conv.unreadCount > 0 ? ` (${conv.unreadCount})` : ''}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="form-error" style={{ marginTop: '8px' }}>
          {error}
        </p>
      )}

      <div className="chat-panel__messages" role="log" aria-live="polite">
        {loading ? (
          <p className="cafe-card__meta">Loading messages…</p>
        ) : messages.length === 0 ? (
          <p className="cafe-card__meta">No messages yet. Say hello below.</p>
        ) : (
          messages.map((m) => {
            const isMine = m.senderId === user?.id;
            return (
              <div
                key={m.id}
                className={`chat-bubble ${isMine ? 'chat-bubble--mine' : 'chat-bubble--theirs'}`}
              >
                {!isMine && <strong className="chat-bubble__sender">{m.senderName}</strong>}
                <p className="chat-bubble__text">{m.content}</p>
                <span className="chat-bubble__meta">
                  {formatMessageTime(m.createdAt)}
                  {isMine && m.readAt ? ' · Seen' : ''}
                </span>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      <form onSubmit={handleSend} className="chat-panel__form">
        <input
          type="text"
          maxLength={2000}
          placeholder="Write a message…"
          aria-label="Chat message"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="btn-forest" disabled={sending || !draft.trim() || !activeConvId}>
          {sending ? 'Sending…' : 'Send'}
        </button>
      </form>
    </section>
  );
}

export default OrderChatPanel;

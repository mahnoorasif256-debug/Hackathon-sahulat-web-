import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import api, { extractApiError } from '../services/api.js';
import { formatDateTime } from '../utils/formatters.js';

const CHAT_POLL_MS = 2500;

export function BookingChatPanel({ booking, currentUser }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const listRef = useRef(null);
  const prevCountRef = useRef(0);

  const bookingId = booking?._id || '';
  const hasProvider = Boolean(booking?.provider);
  const isCancelled = booking?.status === 'Cancelled';
  const currentUserId = String(currentUser?._id || currentUser?.id || '');

  const fetchMessages = useCallback(
    async (initial = false) => {
      if (!bookingId || !hasProvider) {
        setMessages([]);
        return;
      }
      if (initial) {
        setLoading(true);
      }
      try {
        const res = await api.get(`/chat/${bookingId}`);
        const incoming = Array.isArray(res.data.messages) ? res.data.messages : [];
        setMessages(incoming);
        setError('');
      } catch (err) {
        if (initial) {
          setError(extractApiError(err, 'Could not load chat messages.'));
        }
      } finally {
        if (initial) {
          setLoading(false);
        }
      }
    },
    [bookingId, hasProvider]
  );

  useEffect(() => {
    prevCountRef.current = 0;
    setError('');
    setText('');

    if (!bookingId || !hasProvider) {
      setMessages([]);
      setLoading(false);
      return;
    }

    fetchMessages(true);

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchMessages(false);
      }
    }, CHAT_POLL_MS);

    const handleFocus = () => fetchMessages(false);
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', handleFocus);
    };
  }, [bookingId, hasProvider, fetchMessages]);

  useEffect(() => {
    if (messages.length > prevCountRef.current && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
    prevCountRef.current = messages.length;
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || !bookingId || !hasProvider || isCancelled || sending) return;

    setSending(true);
    setError('');
    try {
      const res = await api.post(`/chat/${bookingId}`, { text: clean });
      const created = res.data.message;
      if (created) {
        setMessages((prev) =>
          prev.some((m) => m._id === created._id) ? prev : [...prev, created]
        );
      }
      setText('');
    } catch (err) {
      setError(extractApiError(err, 'Could not send message.'));
    } finally {
      setSending(false);
    }
  };

  if (!booking) return null;

  const counterpartLabel =
    currentUser?.role === 'Customer'
      ? booking.provider?.businessName || 'Assigned Provider'
      : currentUser?.role === 'Admin'
      ? `${booking.customer?.name || 'Customer'} & ${booking.provider?.businessName || 'Provider'}`
      : booking.customer?.name || 'Customer';

  return (
    <div className="pt-4 border-t border-slate-100 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
          <span>Live Booking Chat</span>
        </h4>
        {hasProvider && (
          <span className="text-[11px] text-slate-500 truncate max-w-[160px]">
            with {counterpartLabel}
          </span>
        )}
      </div>

      {!hasProvider ? (
        <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-500">
          {currentUser?.role === 'Provider'
            ? 'Accept this job first to start a private 1-on-1 live chat with the customer.'
            : 'Live chat unlocks automatically as soon as a verified provider accepts your request.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div
            ref={listRef}
            className="h-52 overflow-y-auto rounded-lg bg-slate-50 border border-slate-200/80 p-3 space-y-2.5"
          >
            {loading ? (
              <p className="text-xs text-slate-400 text-center py-12">
                Loading conversation...
              </p>
            ) : messages.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-12">
                No messages yet. Say salam or confirm arrival details below.
              </p>
            ) : (
              messages.map((msg) => {
                const isMine = String(msg.sender) === currentUserId;
                return (
                  <div
                    key={msg._id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-lg px-3 py-2 text-xs leading-relaxed ${
                        isMine
                          ? 'bg-[#059669] text-white'
                          : 'bg-white border border-slate-200 text-slate-800'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1 tabular-nums">
                      {isMine ? 'You' : `${msg.senderName} (${msg.senderRole})`} ·{' '}
                      {formatDateTime(msg.createdAt)}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {error && (
            <p className="text-[11px] font-medium text-rose-700">{error}</p>
          )}

          {isCancelled ? (
            <p className="text-[11px] text-slate-500">
              Messaging is closed because this booking was cancelled.
            </p>
          ) : (
            <form onSubmit={handleSend} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={1000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 min-w-0 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                className="px-3.5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sending ? 'Sending' : 'Send'}</span>
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
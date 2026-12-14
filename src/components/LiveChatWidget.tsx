import { Clock, MessageCircle, Phone, Send, X } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext';
import type { ChatMessageRecord } from '../types/store';
import {
  DEFAULT_CALL_END,
  DEFAULT_CALL_START,
  isWithinCallWindow,
  SUPPORT_PHONE,
  SUPPORT_TEL_URL,
  SUPPORT_WHATSAPP_URL,
  type CallSchedule,
} from '../utils/storeLogic';

const SESSION_KEY = 'alhamd_chat_session_id';

function getOrCreateSessionId(): string {
  try {
    const existing = localStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const generated = `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(SESSION_KEY, generated);
    return generated;
  } catch {
    return `chat-${Date.now()}`;
  }
}

export function LiveChatWidget() {
  const { user, token, cart, isPurchaseMode } = useStore();
  const cartBarVisible = cart.length > 0 || isPurchaseMode;
  const [sessionId] = useState<string>(() => getOrCreateSessionId());
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [senderName, setSenderName] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);

  // نافذة الدعم والدردشة المباشرة
  const [supportOpen, setSupportOpen] = useState(false);
  const [chatVisible, setChatVisible] = useState(false);
  const [schedule, setSchedule] = useState<CallSchedule>({
    start: DEFAULT_CALL_START,
    end: DEFAULT_CALL_END,
  });
  const [now, setNow] = useState<Date>(() => new Date());

  const fetchSchedule = useCallback(async () => {
    try {
      const res = await fetch('/api/support/call-status');
      if (!res.ok) return;
      const data = await res.json();
      if (data?.start && data?.end) {
        setSchedule({ start: data.start, end: data.end });
      }
    } catch {
      // الإعداد الافتراضي يبقى سارياً عند تعذر القراءة
    }
  }, []);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  useEffect(() => {
    if (!supportOpen) return;
    fetchSchedule();
    // إعادة التقييم كل 15 ثانية حتى يتفعّل الزر فور دخول الوقت المحدد
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, [supportOpen, fetchSchedule]);

  const callAllowed = isWithinCallWindow(schedule, now);

  const openSupport = () => {
    setChatVisible(false);
    setNow(new Date());
    setSupportOpen(true);
  };
  const openChat = () => {
    setSupportOpen(false);
    setChatVisible(true);
  };
  const closeAll = () => {
    setSupportOpen(false);
    setChatVisible(false);
  };

  useEffect(() => {
    if (user?.name && !senderName) {
      setSenderName(user.name);
    }
  }, [user, senderName]);

  const fetchMessages = useCallback(async () => {
    try {
      const res = await fetch(`/api/chat/${encodeURIComponent(sessionId)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data)) {
        setMessages(data);
      }
    } catch {
      // ignore transient network errors
    }
  }, [sessionId]);

  useEffect(() => {
    if (!chatVisible) return;
    fetchMessages();
    const interval = setInterval(fetchMessages, 3500);
    return () => clearInterval(interval);
  }, [chatVisible, fetchMessages]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length, chatVisible]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setSending(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          sessionId,
          senderName: senderName.trim() || user?.name || 'عميل المتجر',
          message: draft.trim(),
        }),
      });
      if (res.ok) {
        const created = await res.json();
        setMessages((prev) => [...prev, created]);
        setDraft('');
      }
    } finally {
      setSending(false);
    }
  };

  const isOpen = supportOpen || chatVisible;

  return (
    <>
      {/* زر الدعم العائم — يفتح نافذة الواتساب والمكالمة */}
      <button
        type="button"
        onClick={() => (isOpen ? closeAll() : openSupport())}
        aria-label={isOpen ? 'إغلاق الدعم' : 'الدعم'}
        className={`fixed left-3 sm:left-6 z-40 inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 sm:py-3 rounded-full bg-emerald-900 hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold shadow-lg transition-transform hover:-translate-y-0.5 ${
          cartBarVisible ? 'bottom-44 md:bottom-32' : 'bottom-20 md:bottom-5'
        }`}
      >
        {isOpen ? (
          <X className="w-4 h-4" />
        ) : (
          <MessageCircle className="w-4 h-4" />
        )}
        <span>{isOpen ? 'إغلاق' : 'الدعم'}</span>
      </button>

      {supportOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={closeAll}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="نافذة الدعم"
            className="bg-white rounded-2xl border border-stone-200 w-full max-w-sm p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-stone-900">
                  تواصل مع الدعم
                </h3>
                <p className="text-xs text-stone-500 mt-1">
                  فريق الحمد جملة و تجزئة · رقم الدعم{' '}
                  <span className="font-mono-nums font-bold">{SUPPORT_PHONE}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={closeAll}
                aria-label="إغلاق نافذة الدعم"
                className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <a
              href={SUPPORT_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full py-3 text-sm font-bold text-white bg-emerald-900 hover:bg-emerald-800 rounded-xl"
            >
              <MessageCircle className="w-4 h-4" />
              <span>تواصل على الواتساب</span>
            </a>

            {callAllowed ? (
              <a
                href={SUPPORT_TEL_URL}
                className="flex items-center justify-center gap-2 w-full py-3 text-sm font-bold text-emerald-900 bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 rounded-xl"
              >
                <Phone className="w-4 h-4" />
                <span>اتصل الان</span>
              </a>
            ) : (
              <>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="flex items-center justify-center gap-2 w-full py-3 text-sm font-bold text-stone-400 bg-stone-50 border border-stone-300 rounded-xl cursor-not-allowed"
                >
                  <Phone className="w-4 h-4" />
                  <span>اتصل الان</span>
                </button>
                <p
                  role="status"
                  className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
                >
                  التواصل على الهاتف غير متاح في الوقت الحالي
                </p>
                <p className="text-xs text-stone-600 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0 text-emerald-800" />
                  يكون متاحاً من الساعة {schedule.start} إلى الساعة{' '}
                  {schedule.end}
                </p>
              </>
            )}

            <button
              type="button"
              onClick={openChat}
              className="w-full py-2.5 text-xs font-bold text-stone-700 border border-stone-300 rounded-lg hover:bg-stone-50"
            >
              الدردشة المباشرة مع خدمة العملاء
            </button>
          </div>
        </div>
      )}

      {chatVisible && (
        <div
          role="dialog"
          aria-label="محادثة خدمة العملاء"
          className={`fixed left-4 sm:left-6 z-40 w-[calc(100vw-2rem)] sm:w-96 bg-white border border-stone-200 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[460px] ${
            cartBarVisible ? 'bottom-60 md:bottom-48' : 'bottom-36 md:bottom-20'
          }`}
        >
          <div className="px-4 py-3.5 bg-emerald-950 text-white flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold">دردشة خدمة العملاء</h3>
              <p className="text-[11px] text-emerald-200">
                متصل مباشرة بإدارة متجر الحمد
              </p>
            </div>
            <button
              type="button"
              onClick={closeAll}
              aria-label="إغلاق الدردشة"
              className="p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-emerald-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            ref={listRef}
            className="flex-1 overflow-y-auto p-4 space-y-3 bg-stone-50 min-h-[220px]"
          >
            {messages.length === 0 ? (
              <div className="text-center py-8 text-xs text-stone-500 space-y-1">
                <p className="font-bold text-stone-700">
                  أهلاً بك في متجر الحمد جملة و تجزئة
                </p>
                <p>اكتب رسالتك هنا وسيرد عليك موظف خدمة العملاء فوراً.</p>
              </div>
            ) : (
              messages.map((m) => {
                const isCustomer = m.senderRole === 'customer';
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      isCustomer ? 'items-start' : 'items-end'
                    }`}
                  >
                    <span className="text-[10px] text-stone-500 mb-1 px-1">
                      {m.senderName}
                    </span>
                    <div
                      className={`max-w-[82%] px-3.5 py-2 rounded-xl text-xs sm:text-sm leading-relaxed ${
                        isCustomer
                          ? 'bg-emerald-900 text-white rounded-tr-none'
                          : 'bg-white border border-stone-200 text-stone-900 rounded-tl-none'
                      }`}
                    >
                      {m.message}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSend}
            className="p-3 bg-white border-t border-stone-200 space-y-2"
          >
            {!user && (
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="اسمك (اختياري)"
                className="w-full px-3 py-1.5 text-xs border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-800"
              />
            )}
            <div className="flex items-center gap-2">
              <input
                type="text"
                required
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="اكتب رسالتك لخدمة العملاء..."
                className="flex-1 px-3 py-2 text-xs sm:text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-800"
              />
              <button
                type="submit"
                disabled={sending}
                aria-label="إرسال رسالة الدردشة"
                className="w-10 h-10 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white flex items-center justify-center shrink-0 disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

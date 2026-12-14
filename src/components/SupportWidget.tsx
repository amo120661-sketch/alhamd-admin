import { Clock, MessageCircle, Phone, X } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import {
  DEFAULT_CALL_END,
  DEFAULT_CALL_START,
  formatTime12h,
  isWithinCallWindow,
  SUPPORT_PHONE,
  SUPPORT_TEL_URL,
  SUPPORT_WHATSAPP_URL,
  type CallSchedule,
} from '../utils/storeLogic';

export function SupportWidget() {
  const { cart, isPurchaseMode } = useStore();
  const cartBarVisible = cart.length > 0 || isPurchaseMode;

  const [supportOpen, setSupportOpen] = useState(false);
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
    setNow(new Date());
    setSupportOpen(true);
  };

  return (
    <>
      {/* زر الدعم العائم — يفتح نافذة الواتساب والمكالمة */}
      <button
        type="button"
        onClick={() => (supportOpen ? setSupportOpen(false) : openSupport())}
        aria-label={supportOpen ? 'إغلاق الدعم' : 'الدعم'}
        className={`fixed left-3 sm:left-6 z-40 inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 sm:py-3 rounded-full bg-emerald-900 hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold shadow-lg transition-transform hover:-translate-y-0.5 ${
          cartBarVisible ? 'bottom-44 md:bottom-32' : 'bottom-20 md:bottom-5'
        }`}
      >
        {supportOpen ? (
          <X className="w-4 h-4" />
        ) : (
          <MessageCircle className="w-4 h-4" />
        )}
        <span>{supportOpen ? 'إغلاق' : 'الدعم'}</span>
      </button>

      {supportOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setSupportOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="نافذة الدعم"
            className="bg-white rounded-2xl border border-stone-200 w-full max-w-sm p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-extrabold text-stone-900">
                تواصل مع الدعم
              </h3>
              <button
                type="button"
                onClick={() => setSupportOpen(false)}
                aria-label="إغلاق نافذة الدعم"
                className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3 text-center">
              <p className="text-sm font-extrabold text-emerald-950">
                فريق الحمد جملة و تجزئة
              </p>
              <p className="mt-1.5 flex items-center justify-center gap-2 text-xs font-bold text-emerald-800">
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span>رقم الدعم:</span>
                <span
                  dir="ltr"
                  className="font-mono-nums text-base font-extrabold tracking-wide text-emerald-950"
                >
                  {SUPPORT_PHONE}
                </span>
              </p>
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
                  يكون متاحاً من الساعة {formatTime12h(schedule.start)} إلى
                  الساعة {formatTime12h(schedule.end)}
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

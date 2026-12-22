import { Check, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency, getOfferMinimumError, MIN_INVOICE_TOTAL } from '../utils/storeLogic';

/**
 * شريط سلة التسوق السفلي: يظهر عند تفعيل وضع الشراء أو وجود سلع في السلة،
 * ويعرض المجموع ومقدار ما تبقى للوصول للحد الأدنى للفاتورة (1,000 ج.م).
 */
export function CartBar() {
  const {
    cart,
    totals,
    settings,
    isPurchaseMode,
    exitPurchaseMode,
    setIsCartOpen,
  } = useStore();

  if (cart.length === 0 && !isPurchaseMode) return null;

  const currency = settings?.currency || 'ج.م';
  const subtotal = totals.subtotal;
  const minimumReached = subtotal >= MIN_INVOICE_TOTAL;
  const remaining =
    Math.round(Math.max(0, MIN_INVOICE_TOTAL - subtotal) * 100) / 100;
  const progress = Math.min(100, (subtotal / MIN_INVOICE_TOTAL) * 100);
  const offerRuleError = getOfferMinimumError(cart, currency);

  return (
    <>
      {/* مساحة سفلية حتى لا يغطي الشريط محتوى الصفحة */}
      <div aria-hidden="true" className="h-24 md:h-20" />

      <div className="fixed inset-x-0 bottom-16 md:bottom-4 z-40 px-3 pointer-events-none">
        <div className="pointer-events-auto relative max-w-3xl mx-auto rounded-2xl bg-emerald-950 text-white shadow-2xl shadow-emerald-950/35 border border-emerald-800/70">
          {isPurchaseMode && (
            <button
              type="button"
              onClick={exitPurchaseMode}
              aria-label="إنهاء وضع الشراء"
              title="إنهاء وضع الشراء"
              className="absolute -top-2 -left-2 z-10 w-7 h-7 rounded-full bg-white text-stone-500 hover:text-stone-900 border border-stone-200 shadow-md flex items-center justify-center"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="w-full flex items-center gap-3 px-4 pt-3 pb-2 text-right"
          >
            <span className="relative w-10 h-10 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5 text-amber-300" />
              {totals.itemCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-emerald-950 text-[10px] font-extrabold flex items-center justify-center font-mono-nums">
                  {totals.itemCount}
                </span>
              )}
            </span>

            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-sm font-extrabold">
                <span>سلة التسوق</span>
                <span className="rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-200 text-[10px] font-extrabold px-2 py-0.5">
                  طلباتي
                </span>
              </span>
              <span className="block text-[11px] font-semibold text-emerald-100/80 truncate">
                اضغط لعرض طلباتك وإتمام الطلب
              </span>
            </span>

            <span className="shrink-0 text-left">
              <span
                aria-live="polite"
                className="block text-base font-extrabold text-amber-200 font-mono-nums"
              >
                {formatCurrency(subtotal, currency)}
              </span>
              <span className="block text-[10px] font-semibold text-emerald-200/80">
                المجموع
              </span>
            </span>
          </button>

          <div className="px-4 pb-3">
            <div className="h-2.5 rounded-full bg-white/15 overflow-hidden">
              <span
                className={`block h-full rounded-full transition-[width] duration-500 ${
                  minimumReached ? 'bg-emerald-400' : 'bg-amber-300'
                }`}
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-emerald-100">
                الحد الأدنى للفاتورة{' '}
                {formatCurrency(MIN_INVOICE_TOTAL, currency)}
              </span>
              {minimumReached && !offerRuleError ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-300">
                  <Check className="w-3.5 h-3.5" strokeWidth={3} />
                  <span>تم الوصول للحد الأدنى</span>
                </span>
              ) : offerRuleError ? (
                <span className="text-[11px] font-extrabold text-amber-300">
                  اشترِ منتجات أخرى مع العرض
                </span>
              ) : (
                <span className="text-[11px] font-extrabold text-amber-300 font-mono-nums">
                  متبقي {formatCurrency(remaining, currency)}
                </span>
              )}
            </div>
            {offerRuleError && (
              <p className="mt-2 text-[10px] font-semibold text-amber-200/95 leading-relaxed">
                {offerRuleError}
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

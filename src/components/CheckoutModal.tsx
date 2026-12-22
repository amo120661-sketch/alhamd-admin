import { Banknote, CheckCircle2, MapPin, Phone, UserRound, X } from 'lucide-react';
import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import type { OrderRecord } from '../types/store';
import {
  calculateCartTotals,
  formatCurrency,
  getCartUnitPrice,
  getOfferMinimumError,
  MIN_INVOICE_TOTAL,
  validateCheckoutInput,
} from '../utils/storeLogic';

export function CheckoutModal() {
  const {
    checkoutItems,
    closeCheckout,
    user,
    token,
    settings,
    cart,
    clearCart,
    exitPurchaseMode,
    setIsAuthOpen,
    showToast,
  } = useStore();

  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(
    null
  );

  if (!checkoutItems && !confirmedOrder) return null;

  const currency = settings?.currency || 'ج.م';
  const feeConfig = Number(settings?.deliveryFee ?? 35);
  const freeThreshold = Number(settings?.freeDeliveryThreshold ?? 600);
  const totals = checkoutItems
    ? calculateCartTotals(checkoutItems, feeConfig, freeThreshold)
    : null;
  const minimumReached = Boolean(totals && totals.subtotal >= MIN_INVOICE_TOTAL);
  const offerRuleError = checkoutItems ? getOfferMinimumError(checkoutItems, currency) : null;
  const canSubmitOrder = minimumReached && !offerRuleError;

  // بيانات التوصيل تُجلب تلقائياً من حساب العميل — بدون أي حقول إدخال
  const customerName = (user?.name || '').trim();
  const customerPhone = (user?.phone || '').trim();
  const customerAddress =
    [user?.governorate, user?.center, user?.address]
      .map((part) => (part || '').trim())
      .filter(Boolean)
      .join(' - ') || '';
  const missingFields = [
    !customerName ? 'الاسم' : '',
    !customerPhone ? 'رقم الهاتف' : '',
    !customerAddress ? 'العنوان' : '',
  ].filter(Boolean);
  const accountComplete = missingFields.length === 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutItems) return;

    if (!accountComplete) {
      setErrorMsg(
        `بيانات حسابك غير مكتملة (${missingFields.join(
          '، '
        )}). اضغط «استكمال بيانات الحساب» لإضافتها ثم أعد المحاولة.`
      );
      return;
    }

    const validation = validateCheckoutInput({
      customerName,
      customerPhone,
      customerAddress,
      items: checkoutItems,
    });
    if (!validation.valid) {
      setErrorMsg(validation.error || 'بيانات غير مكتملة.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerAddress,
          notes,
          items: checkoutItems.map((it) => ({
            productId: it.product.id,
            quantity: it.quantity,
            purchaseType: it.purchaseType || 'piece',
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'تعذر إرسال الطلب.');
      }

      // If checkout came from full cart, clear cart
      if (checkoutItems.length === cart.length) {
        const cartIds = new Set(cart.map((c) => c.product.id));
        if (checkoutItems.every((c) => cartIds.has(c.product.id))) {
          clearCart();
          exitPurchaseMode();
        }
      }
      setConfirmedOrder(data);
      showToast(`تم تأكيد الطلب رقم ${data.orderNumber}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء الطلب');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseAll = () => {
    setConfirmedOrder(null);
    setErrorMsg(null);
    closeCheckout();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="إتمام الطلب"
    >
      <div className="bg-white border border-stone-200 rounded-2xl max-w-xl w-full overflow-hidden my-auto max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between shrink-0">
          <h2 className="text-lg font-extrabold text-stone-900">
            {confirmedOrder ? 'تم تأكيد الطلب بنجاح' : 'إتمام الطلب'}
          </h2>
          <button
            type="button"
            onClick={handleCloseAll}
            aria-label="إغلاق نافذة إتمام الطلب"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-stone-500 hover:text-stone-900 hover:bg-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="p-6 space-y-5 text-center overflow-y-auto">
            <CheckCircle2 className="w-14 h-14 text-emerald-700 mx-auto" />
            <div>
              <p className="text-sm text-stone-600">رقم الطلب المرجعي</p>
              <p className="mt-1 text-2xl font-extrabold font-mono-nums text-emerald-950">
                {confirmedOrder.orderNumber}
              </p>
              <p className="mt-2 text-sm text-stone-600">
                شكراً لك {confirmedOrder.customerName}، سيتم التواصل معك على الرقم{' '}
                <span className="font-mono-nums font-bold">
                  {confirmedOrder.customerPhone}
                </span>{' '}
                لتوصيل الطلب.
              </p>
            </div>

            <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 text-right space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-stone-500">طريقة الدفع</span>
                <span className="font-bold text-stone-900">
                  الدفع عند الاستلام
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">حالة الطلب</span>
                <span className="font-bold text-emerald-800">قيد المراجعة</span>
              </div>
              <div className="flex justify-between border-t border-stone-200 pt-2 font-extrabold text-base">
                <span>الإجمالي المطلوب عند الاستلام</span>
                <span className="font-mono-nums text-emerald-950">
                  {formatCurrency(confirmedOrder.totalAmount, currency)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCloseAll}
              className="w-full py-3 bg-emerald-900 hover:bg-emerald-800 text-white font-bold rounded-xl text-sm transition-colors"
            >
              متابعة التسوق
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="flex flex-col flex-1 min-h-0"
          >
            <div className="p-6 space-y-4 overflow-y-auto flex-1">
            {/* COD Payment Method Callout */}
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
              <Banknote className="w-5 h-5 text-emerald-800 shrink-0" />
              <div className="text-xs sm:text-sm">
                <p className="font-bold text-emerald-950">
                  طريقة الدفع المتاحة: الدفع عند الاستلام
                </p>
                <p className="text-emerald-800">
                  ادفع نقداً للمندوب فور استلام وفحص طلبك بالكامل.
                </p>
              </div>
            </div>

            {checkoutItems && totals && (
              <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-2">
                {minimumReached && !offerRuleError ? (
                  <div className="flex items-center justify-center gap-2 rounded-lg bg-emerald-600 text-white px-3 py-2 text-xs font-extrabold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>تم الوصول للحد الأدنى للفاتورة</span>
                  </div>
                ) : !minimumReached ? (
                  <p className="rounded-lg bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2 text-xs font-bold">
                    الحد الأدنى للفاتورة {formatCurrency(MIN_INVOICE_TOTAL, currency)} — أضف منتجات بقيمة{' '}
                    {formatCurrency(
                      Math.max(0, MIN_INVOICE_TOTAL - totals.subtotal),
                      currency
                    )}{' '}
                    لإتمام الطلب.
                  </p>
                ) : (
                  <p className="rounded-lg bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2 text-xs font-bold leading-relaxed">
                    {offerRuleError}
                  </p>
                )}
                <p className="text-xs font-bold text-stone-500">ملخص المنتجات</p>
                <div className="max-h-36 overflow-y-auto space-y-1.5">
                  {checkoutItems.map((it) => {
                    const price = getCartUnitPrice(
                      it.product,
                      it.quantity,
                      it.purchaseType
                    );
                    return (
                      <div
                        key={`${it.product.id}-${it.purchaseType || 'piece'}`}
                        className="flex justify-between text-xs sm:text-sm text-stone-800"
                      >
                        <span className="truncate ml-2">
                          {it.product.name} × {it.quantity}{' '}
                          {it.purchaseType === 'carton' ? 'كرتونة' : 'قطعة'}
                        </span>
                        <span className="font-mono-nums font-bold shrink-0">
                          {formatCurrency(price * it.quantity, currency)}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="pt-2 border-t border-stone-200 flex justify-between text-xs text-stone-600">
                  <span>رسوم التوصيل</span>
                  <span className="font-mono-nums">
                    {totals.deliveryFee === 0
                      ? 'مجاني'
                      : formatCurrency(totals.deliveryFee, currency)}
                  </span>
                </div>
                <div className="flex justify-between text-sm sm:text-base font-extrabold text-emerald-950">
                  <span>الإجمالي عند الاستلام</span>
                  <span className="font-mono-nums">
                    {formatCurrency(totals.total, currency)}
                  </span>
                </div>
              </div>
            )}

            {/* بيانات التوصيل تُعرض للقراءة فقط وتُجلب من حساب العميل */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-emerald-950 inline-flex items-center gap-1.5">
                  <UserRound className="w-4 h-4 shrink-0" />
                  <span>بيانات التوصيل من حسابك</span>
                </p>
                <span className="text-[10px] font-bold text-emerald-800 bg-white border border-emerald-200 rounded-full px-2 py-0.5 whitespace-nowrap">
                  تُجلب تلقائياً
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5 text-sm">
                <div className="flex items-start gap-1.5">
                  <UserRound className="w-3.5 h-3.5 mt-0.5 text-emerald-700 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-stone-500">الاسم</p>
                    <p
                      className={`font-bold truncate ${
                        customerName ? 'text-stone-900' : 'text-amber-700'
                      }`}
                    >
                      {customerName || 'غير مسجل'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-1.5">
                  <Phone className="w-3.5 h-3.5 mt-0.5 text-emerald-700 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-stone-500">
                      رقم الهاتف
                    </p>
                    <p
                      dir="ltr"
                      className={`font-bold truncate text-right ${
                        customerPhone ? 'text-stone-900 font-mono-nums' : 'text-amber-700'
                      }`}
                    >
                      {customerPhone || 'غير مسجل'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-1.5 sm:col-span-2">
                  <MapPin className="w-3.5 h-3.5 mt-0.5 text-emerald-700 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-stone-500">
                      عنوان التوصيل
                    </p>
                    <p
                      className={`font-bold leading-snug ${
                        customerAddress ? 'text-stone-900' : 'text-amber-700'
                      }`}
                    >
                      {customerAddress || 'غير مسجل'}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-emerald-900/80 leading-relaxed border-t border-emerald-200/70 pt-2">
                لا تحتاج إلى كتابة الاسم أو الهاتف أو العنوان — يُرسل الطلب
                ببيانات حسابك مباشرة. لتغييرها حدّث بيانات حسابك أولاً.
              </p>
            </div>

            {!accountComplete && (
              <p
                role="alert"
                className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2"
              >
                بيانات حسابك غير مكتملة ({missingFields.join('، ')}). اضغط
                «استكمال بيانات الحساب» بالأسفل لإضافتها حتى نتمكن من توصيل طلبك.
              </p>
            )}

            <div>
              <label
                htmlFor="checkout-notes"
                className="block text-xs font-bold text-stone-700 mb-1"
              >
                ملاحظات إضافية (اختياري)
              </label>
              <input
                id="checkout-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="مثال: التوصيل بعد الساعة 5 مساءً"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-800"
              />
            </div>

            </div>

            <div className="border-t border-stone-200 p-4 space-y-2 shrink-0 bg-white">
              {!accountComplete && (
                <button
                  type="button"
                  onClick={() => setIsAuthOpen(true)}
                  className="w-full py-2.5 px-4 text-sm font-bold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-xl transition-colors"
                >
                  استكمال بيانات الحساب (الاسم / الهاتف / العنوان)
                </button>
              )}

              {errorMsg && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
                >
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || !canSubmitOrder}
                className="w-full py-3.5 px-4 text-sm font-bold text-white bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 disabled:cursor-not-allowed rounded-xl transition-colors"
              >
                {submitting
                  ? 'جاري تأكيد الطلب...'
                  : 'تأكيد الطلب (الدفع عند الاستلام)'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

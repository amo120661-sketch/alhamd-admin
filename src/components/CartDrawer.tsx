import {
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../context/StoreContext';
import {
  calculateCartTotals,
  formatCurrency,
  getCartUnitPrice,
  getItemBottles,
  getOfferMinimumError,
  MIN_INVOICE_TOTAL,
  type CartItem,
} from '../utils/storeLogic';
import { ImageWithFallback } from './ImageWithFallback';

/** مفتاح يميّز سطر السلة (منتج + نوع الشراء) */
const lineKey = (item: CartItem) =>
  `${item.product.id}-${item.purchaseType || 'piece'}`;

export function CartDrawer() {
  const {
    isCartOpen,
    setIsCartOpen,
    cart,
    totals,
    settings,
    updateCartQty,
    removeFromCart,
    openCheckout,
  } = useStore();

  // السلة تبدأ بكل المنتجات محددة، ويمكن للمستخدم إلغاء تحديد ما لا يريده
  const [deselected, setDeselected] = useState<Set<string>>(new Set());

  if (!isCartOpen) return null;

  const currency = settings?.currency || 'ج.م';
  const selectedItems = cart.filter((item) => !deselected.has(lineKey(item)));
  const allSelected = cart.length > 0 && selectedItems.length === cart.length;

  const fee = Number(settings?.deliveryFee ?? 35);
  const threshold = Number(settings?.freeDeliveryThreshold ?? 600);
  const selectedTotals = calculateCartTotals(selectedItems, fee, threshold);

  const minimumReached = selectedTotals.subtotal >= MIN_INVOICE_TOTAL;
  const remainingForMinimum = Math.max(
    0,
    Math.round((MIN_INVOICE_TOTAL - selectedTotals.subtotal) * 100) / 100
  );
  const offerRuleError = getOfferMinimumError(selectedItems, currency);
  const canCheckout = minimumReached && !offerRuleError;

  const toggleLine = (key: string) => {
    setDeselected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleAll = () => {
    setDeselected(allSelected ? new Set(cart.map(lineKey)) : new Set());
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="سلة التسوق"
    >
      <div className="bg-white w-full max-w-md h-full flex flex-col border-r border-stone-200">
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-emerald-900" />
            <h2 className="text-lg font-extrabold text-stone-900">
              سلة التسوق ({totals.itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            aria-label="إغلاق سلة التسوق"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-stone-500 hover:text-stone-900 hover:bg-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cart.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-12 h-12 text-stone-300 mx-auto" />
              <p className="text-base font-bold text-stone-800">
                سلة التسوق فارغة حالياً
              </p>
              <p className="text-sm text-stone-500">
                تصفح المنتجات وأضف ما تحتاجه بالكرتونة أو بالقطعة.
              </p>
            </div>
          ) : (
            <>
              {/* تحديد السلع المطلوب شراؤها أو حذفها من السلة */}
              <div className="flex items-center justify-between gap-2 pb-1">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-stone-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    className="w-4 h-4 rounded accent-emerald-800"
                  />
                  <span>تحديد الكل للشراء</span>
                </label>
                <span className="text-[11px] font-semibold text-stone-500 font-mono-nums">
                  {selectedItems.length} من {cart.length} محدد
                </span>
              </div>

              {cart.map(({ product, quantity, purchaseType }) => {
                const key = lineKey({ product, quantity, purchaseType });
                const selected = !deselected.has(key);
                const unitPrice = getCartUnitPrice(
                  product,
                  quantity,
                  purchaseType
                );
                const bottles = getItemBottles({
                  product,
                  quantity,
                  purchaseType,
                });
                return (
                  <div
                    key={key}
                    className={`flex gap-3 pb-4 border-b border-stone-100 transition-opacity ${
                      selected ? '' : 'opacity-60'
                    }`}
                  >
                    <label
                      className="pt-1 shrink-0 cursor-pointer"
                      aria-label={`تحديد ${product.name} للشراء`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleLine(key)}
                        className="w-4 h-4 rounded accent-emerald-800"
                      />
                    </label>

                    <div className="w-20 h-20 rounded-lg overflow-hidden bg-stone-100 shrink-0 border border-stone-200">
                      <ImageWithFallback
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-bold text-stone-900 line-clamp-1">
                        {product.name}
                      </h3>
                      <div className="mt-1 flex items-center gap-2 text-xs text-stone-500 font-mono-nums">
                        <span>{formatCurrency(unitPrice, currency)}</span>
                        <span className="font-semibold text-emerald-800">
                          {purchaseType === 'carton' ? '/ كرتونة' : '/ قطعة'}
                        </span>
                        {purchaseType === 'carton' && (
                          <span className="text-stone-500">
                            ({bottles} زجاجة)
                          </span>
                        )}
                      </div>
                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="inline-flex items-center border border-stone-200 rounded-lg">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(
                                product.id,
                                quantity - 1,
                                purchaseType
                              )
                            }
                            aria-label={`إنقاص كمية ${product.name}`}
                            className="w-8 h-8 flex items-center justify-center text-stone-700 hover:bg-stone-100"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-9 text-center text-xs font-bold font-mono-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(
                                product.id,
                                quantity + 1,
                                purchaseType
                              )
                            }
                            aria-label={`زيادة كمية ${product.name}`}
                            className="w-8 h-8 flex items-center justify-center text-stone-700 hover:bg-stone-100"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            removeFromCart(product.id, purchaseType)
                          }
                          aria-label={`حذف ${product.name} من السلة`}
                          title="حذف من السلة"
                          className="p-2 text-stone-400 hover:text-rose-600 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-5 border-t border-stone-200 bg-stone-50 space-y-3">
            {/* الحد الأدنى للفاتورة (محسوب على السلع المحددة فقط) */}
            {selectedItems.length === 0 ? (
              <div className="rounded-lg bg-stone-100 border border-stone-200 px-3 py-2.5 text-xs font-bold text-stone-600 text-center">
                حدّد منتجاً واحداً على الأقل لإتمام الطلب.
              </div>
            ) : minimumReached ? (
              <div className="flex items-center justify-center gap-2 rounded-lg bg-emerald-600 text-white px-3 py-2.5 text-xs font-extrabold shadow-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>تم الوصول للحد الأدنى للفاتورة</span>
              </div>
            ) : (
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs text-amber-900">
                <p className="font-bold">
                  الحد الأدنى للفاتورة{' '}
                  {formatCurrency(MIN_INVOICE_TOTAL, currency)}
                </p>
                <p className="mt-0.5">
                  أضف منتجات بقيمة{' '}
                  <strong className="font-mono-nums">
                    {formatCurrency(remainingForMinimum, currency)}
                  </strong>{' '}
                  لإتمام الطلب.
                </p>
              </div>
            )}

            {selectedTotals.subtotal > 0 &&
              selectedTotals.remainingForFreeDelivery === 0 && (
                <p className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                  <Truck className="w-4 h-4" />
                  <span>مؤهل للتوصيل المجاني</span>
                </p>
              )}

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-stone-600">
                <span>المجموع الفرعي</span>
                <span className="font-mono-nums font-semibold">
                  {formatCurrency(selectedTotals.subtotal, currency)}
                </span>
              </div>
              {selectedTotals.wholesaleSavings > 0 && (
                <div className="flex justify-between text-emerald-800 text-xs font-semibold">
                  <span>توفير سعر الكرتونة</span>
                  <span className="font-mono-nums">
                    - {formatCurrency(selectedTotals.wholesaleSavings, currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-stone-600">
                <span>رسوم التوصيل</span>
                <span className="font-mono-nums font-semibold">
                  {selectedTotals.deliveryFee === 0
                    ? 'مجاني'
                    : formatCurrency(selectedTotals.deliveryFee, currency)}
                </span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-stone-900 pt-2 border-t border-stone-200">
                <span>الإجمالي</span>
                <span className="font-mono-nums text-emerald-950">
                  {formatCurrency(selectedTotals.total, currency)}
                </span>
              </div>
            </div>

            {offerRuleError && (
              <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 leading-relaxed">
                {offerRuleError}
              </p>
            )}

            <button
              type="button"
              disabled={selectedItems.length === 0 || !canCheckout}
              onClick={() => openCheckout(selectedItems)}
              className="w-full py-3.5 px-4 text-sm font-bold text-white bg-emerald-900 hover:bg-emerald-800 disabled:bg-stone-400 disabled:cursor-not-allowed rounded-xl transition-colors"
            >
              {selectedItems.length === 0
                ? 'حدّد منتجات للشراء'
                : !minimumReached
                  ? `الحد الأدنى للفاتورة ${formatCurrency(MIN_INVOICE_TOTAL, currency)}`
                  : offerRuleError
                    ? 'أضف منتجات أخرى لإتمام شراء العرض'
                    : `إتمام الطلب (${selectedItems.length}) · الدفع عند الاستلام`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

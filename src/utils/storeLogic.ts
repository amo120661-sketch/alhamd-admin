export interface StoreProduct {
  id: number;
  name: string;
  description: string;
  price: number;
  wholesalePrice: number | null;
  minWholesaleQty: number;
  discountValue: string | null;
  imageUrl: string;
  categoryId: number | null;
  categoryName: string;
  isJuiceSection: boolean;
  isFeatured: boolean;
  stock: number;
  unit: string;
  createdAt?: string;
}

export type PurchaseType = 'piece' | 'carton';

/** الحد الأدنى لقيمة الفاتورة قبل إتمام الطلب */
export const MIN_INVOICE_TOTAL = 1000;

/**
 * عنوان مميّز يُخزَّن به طلب استعادة كلمة المرور داخل جدول رسائل الدعم،
 * حتى تعرضه لوحة التحكم في بطاقة مستقلة أعلى صفحة إدارة المستخدمين.
 */
export const PASSWORD_RESET_SUBJECT = 'طلب استعادة كلمة المرور';

/** الرسالة التي تظهر للمستخدم بعد إرسال طلب استعادة كلمة المرور */
export const PASSWORD_RESET_NOTICE =
  'سيقوم الدعم بالتواصل معك في اقرب وقت.';

/** رقم دعم المتجر المستخدم في نافذة الدعم (واتساب + مكالمة هاتفية) */
export const SUPPORT_PHONE = '01159226624';
export const SUPPORT_WHATSAPP_URL = 'https://wa.me/201159226624';
export const SUPPORT_TEL_URL = 'tel:01159226624';

/**
 * يُخزَّن جدول إعدادات المكالمة كصف مميّز داخل support_messages لأن مفتاح
 * REST المتاح لا يسمح بإضافة عمود جديد؛ يُستبعد هذا الصف من قائمة الرسائل.
 */
export const CALL_SCHEDULE_SUBJECT = '__alhamd_call_schedule__';
export const DEFAULT_CALL_START = '09:00';
export const DEFAULT_CALL_END = '18:00';

export interface CallSchedule {
  start: string;
  end: string;
}

/** عرض أوقات الدعم للعميل بنظام 12 ساعة (ص/م) بدل 24 ساعة */
export function formatTime12h(hhmm: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!match) return String(hhmm || '');
  const hour = Number(match[1]);
  if (!Number.isFinite(hour) || hour < 0 || hour > 23) return String(hhmm);
  const suffix = hour < 12 ? 'ص' : 'م';
  return `${hour % 12 || 12}:${match[2]} ${suffix}`;
}

/** الوقت الحالي بتوقيت القاهرة بصيغة HH:MM (يتجاهل التوقيت الصيفي القديم) */
export function currentCairoTime(at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(at);
  const hour = parts.find((p) => p.type === 'hour')?.value || '00';
  const minute = parts.find((p) => p.type === 'minute')?.value || '00';
  return `${hour === '24' ? '00' : hour}:${minute}`;
}

/**
 * يحدد ما إذا كان زر «اتصل الان» مفعّلاً حسب الفترة التي يعيّنها المشرف.
 * الفترة التي تبدأ وتنتهي في نفس الساعة تعني متاح طوال اليوم، وتدعم
 * أيضاً الفترات التي تمتد عبر منتصف الليل (مثل 22:00 إلى 06:00).
 */
export function isWithinCallWindow(
  schedule: CallSchedule,
  at: Date = new Date()
): boolean {
  const { start, end } = schedule;
  if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) return false;
  if (start === end) return true;
  const now = currentCairoTime(at);
  if (start < end) return now >= start && now < end;
  return now >= start || now < end;
}

export interface CartItem {
  product: StoreProduct;
  /** عدد القطع/الزجاجات أو عدد الكراتين حسب نوع الشراء */
  quantity: number;
  /** عند غيابه يُطبَّق السعر التلقائي القديم (توافق مع السلة المحفوظة) */
  purchaseType?: PurchaseType;
}

export interface CartTotals {
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  remainingForFreeDelivery: number;
  total: number;
  wholesaleSavings: number;
}

export interface OrderValidationInput {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: CartItem[];
}

export function getEffectiveUnitPrice(
  product: Pick<StoreProduct, 'price' | 'wholesalePrice' | 'minWholesaleQty'>,
  quantity: number
): number {
  const retail = Number(product.price) || 0;
  const cartonPrice =
    product.wholesalePrice !== null && product.wholesalePrice !== undefined
      ? Number(product.wholesalePrice)
      : 0;
  const perCarton = Math.max(1, Number(product.minWholesaleQty) || 12);
  const pricePerBottle = cartonPrice > 0 ? cartonPrice / perCarton : 0;

  if (
    cartonPrice > 0 &&
    pricePerBottle > 0 &&
    pricePerBottle < retail &&
    quantity >= perCarton
  ) {
    return Math.round(pricePerBottle * 100) / 100;
  }
  return retail;
}

/** عدد الزجاجات/القطع داخل الكرتونة الواحدة */
export function getCartonBottles(
  product: Pick<StoreProduct, 'minWholesaleQty'>
): number {
  return Math.max(1, Number(product.minWholesaleQty) || 12);
}

/**
 * سعر الوحدة حسب اختيار المشتري:
 * - كرتونة: سعر الكرتونة كاملة (الكمية تُحسب كراتين)
 * - قطعة أو غير محدد: سعر القطعة مع تطبيق سعر الجملة تلقائياً عند بلوغ عدد الكرتونة
 */
export function getCartUnitPrice(
  product: Pick<StoreProduct, 'price' | 'wholesalePrice' | 'minWholesaleQty'>,
  quantity: number,
  purchaseType?: PurchaseType
): number {
  if (purchaseType === 'carton') {
    const cartonPrice = Number(product.wholesalePrice) || 0;
    return cartonPrice > 0 ? cartonPrice : Number(product.price) || 0;
  }
  // الشراء بالقطعة: يُطبَّق سعر الجملة تلقائياً عند بلوغ عدد الكرتونة
  return getEffectiveUnitPrice(product, quantity);
}

/** مجموع السلة قبل رسوم التوصيل — يُستخدم للتحقق من الحد الأدنى للفاتورة */
export function getCartSubtotal(items: CartItem[]): number {
  let subtotal = 0;
  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    if (qty === 0) continue;
    subtotal += getCartUnitPrice(item.product, qty, item.purchaseType) * qty;
  }
  return Math.round(subtotal * 100) / 100;
}

export function hasMinimumInvoice(items: CartItem[]): boolean {
  return getCartSubtotal(items) >= MIN_INVOICE_TOTAL;
}

/** عناصر العروض: منتجات عليها خصم يحدده المدير */
export function hasOfferItems(items: CartItem[]): boolean {
  return items.some((i) => Boolean(String(i.product.discountValue || '').trim()));
}

/** إجمالي السلة بدون منتجات العروض */
export function getNonOfferSubtotal(items: CartItem[]): number {
  return getCartSubtotal(
    items.filter((i) => !Boolean(String(i.product.discountValue || '').trim()))
  );
}

/**
 * قاعدة شراء العرض: إذا كانت السلة تحتوي على عرض، فيجب أن تكون قيمة
 * المنتجات الأخرى (غير العروض) >= الحد الأدنى للفاتورة.
 * أي: سعر العرض + منتجات أخرى بقيمة الحد الأدنى للفاتورة على الأقل.
 */
export function getOfferMinimumError(
  items: CartItem[],
  currency = 'ج.م'
): string | null {
  if (!hasOfferItems(items)) return null;
  const nonOfferSubtotal = getNonOfferSubtotal(items);
  if (nonOfferSubtotal >= MIN_INVOICE_TOTAL) return null;
  const remaining = Math.round((MIN_INVOICE_TOTAL - nonOfferSubtotal) * 100) / 100;
  return `لشراء العرض يجب إضافة منتجات أخرى (غير العروض) بقيمة الحد الأدنى للفاتورة ${formatCurrency(MIN_INVOICE_TOTAL, currency)}. متبقٍ ${formatCurrency(remaining, currency)}.`;
}

/** عدد الزجاجات الفعلي في العنصر (كرتونة = عدد الكراتين × زجاجات الكرتونة) */
export function getItemBottles(item: CartItem): number {
  const qty = Math.max(0, Math.floor(item.quantity));
  return item.purchaseType === 'carton'
    ? qty * getCartonBottles(item.product)
    : qty;
}

export function calculateCartTotals(
  items: CartItem[],
  deliveryFeeConfig = 35,
  freeDeliveryThreshold = 600
): CartTotals {
  let itemCount = 0;
  let subtotal = 0;
  let retailTotal = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    if (qty === 0) continue;
    const retailPrice = Number(item.product.price) || 0;
    const unitPrice = getCartUnitPrice(item.product, qty, item.purchaseType);
    const bottles = getItemBottles(item);
    itemCount += bottles;
    subtotal += unitPrice * qty;
    retailTotal += retailPrice * bottles;
  }

  subtotal = Math.round(subtotal * 100) / 100;
  retailTotal = Math.round(retailTotal * 100) / 100;
  const wholesaleSavings = Math.max(0, Math.round((retailTotal - subtotal) * 100) / 100);

  const deliveryFee =
    subtotal === 0 || subtotal >= freeDeliveryThreshold ? 0 : Math.max(0, deliveryFeeConfig);
  const remainingForFreeDelivery =
    subtotal >= freeDeliveryThreshold
      ? 0
      : Math.max(0, Math.round((freeDeliveryThreshold - subtotal) * 100) / 100);

  return {
    itemCount,
    subtotal,
    deliveryFee,
    freeDeliveryThreshold,
    remainingForFreeDelivery,
    total: Math.round((subtotal + deliveryFee) * 100) / 100,
    wholesaleSavings,
  };
}

export function formatCurrency(amount: number, currency = 'ج.م'): string {
  const numeric = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: numeric % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(numeric);
  return `${formatted} ${currency}`;
}

export function filterProducts(
  products: StoreProduct[],
  options: {
    categoryName?: string | null;
    searchQuery?: string;
    onlyJuices?: boolean;
  }
): StoreProduct[] {
  const query = normalizeArabicText(options.searchQuery || '');
  return products.filter((p) => {
    if (options.onlyJuices && !p.isJuiceSection) return false;
    if (
      options.categoryName &&
      options.categoryName !== 'الكل' &&
      p.categoryName !== options.categoryName
    ) {
      return false;
    }
    if (query) {
      const hay = normalizeArabicText(
        `${p.name} ${p.description} ${p.categoryName}`
      );
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

/** توحيد الحروف العربية حتى يجد البحث الكلمات مهما اختلفت الهمزات والتاء المربوطة */
export function normalizeArabicText(text: string): string {
  return text
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function validateCheckoutInput(input: OrderValidationInput): {
  valid: boolean;
  error?: string;
} {
  if (!input.items || input.items.length === 0) {
    return { valid: false, error: 'السلة فارغة، أضف منتجات أولاً.' };
  }
  const subtotal = getCartSubtotal(input.items);
  if (subtotal < MIN_INVOICE_TOTAL) {
    const remaining = Math.round((MIN_INVOICE_TOTAL - subtotal) * 100) / 100;
    return {
      valid: false,
      error: `الحد الأدنى للفاتورة ${formatCurrency(
        MIN_INVOICE_TOTAL
      )}. أضف منتجات بقيمة ${formatCurrency(remaining)} لإتمام الطلب.`,
    };
  }
  const offerError = getOfferMinimumError(input.items);
  if (offerError) {
    return { valid: false, error: offerError };
  }
  const name = (input.customerName || '').trim();
  const phone = (input.customerPhone || '').trim();
  const address = (input.customerAddress || '').trim();

  if (name.length < 2) {
    return { valid: false, error: 'يرجى إدخال الاسم الكامل بشكل صحيح.' };
  }
  const normalizedPhone = phone.replace(/[\s\-+()]/g, '');
  if (!/^\d{8,15}$/.test(normalizedPhone)) {
    return { valid: false, error: 'يرجى إدخال رقم هاتف صحيح (8 إلى 15 رقماً).' };
  }
  if (address.length < 6) {
    return { valid: false, error: 'يرجى إدخال عنوان التوصيل بالتفصيل.' };
  }
  return { valid: true };
}

export interface RegistrationInput {
  name: string;
  storeName: string;
  phone: string;
  password: string;
  governorate: string;
  center: string;
  address: string;
}

export function normalizePhone(phone: string): string {
  return (phone || '').replace(/[\s\-+()]/g, '');
}

export function validateRegistrationInput(input: RegistrationInput): {
  valid: boolean;
  error?: string;
  phone?: string;
} {
  if (!(input.name || '').trim()) {
    return { valid: false, error: 'يرجى إدخال إسم العميل.' };
  }
  if (!(input.storeName || '').trim()) {
    return { valid: false, error: 'يرجى إدخال اسم المحل.' };
  }
  const phone = normalizePhone(input.phone);
  if (!/^\d{11}$/.test(phone)) {
    return { valid: false, error: 'يجب أن يكون رقم الهاتف 11 رقماً بالضبط.' };
  }
  if ((input.password || '').length < 6) {
    return { valid: false, error: 'كلمة المرور يجب ألا تقل عن 6 أحرف.' };
  }
  if (!(input.governorate || '').trim()) {
    return { valid: false, error: 'يرجى إدخال المحافظة.' };
  }
  if (!(input.center || '').trim()) {
    return { valid: false, error: 'يرجى إدخال المركز.' };
  }
  if (!(input.address || '').trim()) {
    return { valid: false, error: 'يرجى إدخال عنوان المحل.' };
  }
  return { valid: true, phone };
}

export interface ProfileInput {
  name: string;
  phone: string;
  governorate: string;
  center: string;
  address: string;
}

/** التحقق من بيانات الحساب قبل حفظها من صفحة «حسابي» */
export function validateProfileInput(input: ProfileInput): {
  valid: boolean;
  error?: string;
} {
  if ((input.name || '').trim().length < 2) {
    return { valid: false, error: 'يرجى إدخال الاسم بشكل صحيح.' };
  }
  const phone = normalizePhone(input.phone);
  if (!/^\d{11}$/.test(phone)) {
    return { valid: false, error: 'يجب أن يكون رقم الهاتف 11 رقماً بالضبط.' };
  }
  if (!(input.governorate || '').trim()) {
    return { valid: false, error: 'يرجى اختيار المحافظة.' };
  }
  if (!(input.center || '').trim()) {
    return { valid: false, error: 'يرجى اختيار المركز.' };
  }
  if (!(input.address || '').trim()) {
    return { valid: false, error: 'يرجى إدخال عنوان التوصيل.' };
  }
  return { valid: true };
}

export function nextSlideIndex(current: number, total: number, step = 1): number {
  if (total <= 0) return 0;
  return ((current + step) % total + total) % total;
}

export function getOrderStatusLabel(status: string): string {
  switch (status) {
    case 'pending':
      return 'قيد المراجعة';
    case 'processing':
      return 'جاري التجهيز';
    case 'shipped':
      return 'تم الشحن';
    case 'delivered':
      return 'تم التسليم';
    case 'cancelled':
      return 'ملغي';
    default:
      return status;
  }
}

export function getRoleLabel(role: string): string {
  switch (role) {
    case 'admin':
      return 'مدير عام';
    case 'manager':
      return 'مدير متجر';
    default:
      return 'عميل';
  }
}

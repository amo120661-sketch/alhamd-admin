import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  LogOut,
  Package,
  Save,
  User as UserIcon,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { EGYPT_GOVERNORATES, centersOf } from '../data/egyptLocations';
import type { OrderRecord } from '../types/store';
import {
  formatCurrency,
  getOrderStatusLabel,
  getRoleLabel,
  PASSWORD_RESET_NOTICE,
  validateProfileInput,
  validateRegistrationInput,
} from '../utils/storeLogic';

interface AuthModalProps {
  /** يُستدعى بعد الدخول أو إنشاء الحساب للانتقال إلى قائمة الأقسام */
  onAuthenticated?: () => void;
}

export function AuthModal({ onAuthenticated }: AuthModalProps) {
  const {
    isAuthOpen,
    setIsAuthOpen,
    user,
    token,
    settings,
    loginWithPassword,
    registerAccount,
    updateAccount,
    logout,
  } = useStore();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [name, setName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotMessage, setForgotMessage] = useState(PASSWORD_RESET_NOTICE);
  const [governorate, setGovernorate] = useState('');
  const [center, setCenter] = useState('');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [myOrders, setMyOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // تبويبات الحساب: الطلبات أولاً عند فتح الملف الشخصي
  const [tab, setTab] = useState<'profile' | 'orders'>('orders');

  const [profileName, setProfileName] = useState('');
  const [profileStoreName, setProfileStoreName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileGovernorate, setProfileGovernorate] = useState('');
  const [profileCenter, setProfileCenter] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);

  // تعبئة الحقول ببيانات الحساب الحالية عند فتح النافذة
  useEffect(() => {
    if (!isAuthOpen || !user) return;
    setProfileName(user.name || '');
    setProfileStoreName(user.storeName || '');
    setProfilePhone(user.phone || '');
    setProfileGovernorate(user.governorate || '');
    setProfileCenter(user.center || '');
    setProfileAddress(user.address || '');
    setProfileError(null);
    setProfileSaved(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError(null);
    setPasswordSaved(false);
    setTab('orders');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthOpen, user?.id]);

  useEffect(() => {
    if (!isAuthOpen || !user || !token) return;
    setLoadingOrders(true);
    fetch('/api/my-orders', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setMyOrders(Array.isArray(data) ? data : []))
      .catch(() => setMyOrders([]))
      .finally(() => setLoadingOrders(false));
  }, [isAuthOpen, user, token]);

  if (!isAuthOpen) return null;

  const currency = settings?.currency || 'ج.م';

  const fieldClass =
    'w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-800';
  const labelClass = 'block text-xs font-bold text-stone-700 mb-1';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (mode === 'forgot') {
      const value = identifier.trim();
      if (!value) {
        setErrorMsg('يرجى إدخال رقم الهاتف المسجل أو البريد الإلكتروني.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await fetch('/api/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: value }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            data?.error || 'تعذر إرسال الطلب، يرجى المحاولة مرة أخرى.'
          );
        }
        setForgotMessage(
          typeof data?.message === 'string' && data.message
            ? data.message
            : PASSWORD_RESET_NOTICE
        );
        setForgotSent(true);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'تعذر إرسال الطلب.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      const validation = validateRegistrationInput({
        name,
        storeName,
        phone,
        password,
        governorate,
        center,
        address,
      });
      if (!validation.valid) {
        setErrorMsg(validation.error || 'بيانات التسجيل غير مكتملة.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithPassword(identifier, password, rememberMe);
      } else {
        await registerAccount({
          name,
          storeName,
          phone,
          password,
          governorate,
          center,
          address,
        });
      }
      setIsAuthOpen(false);
      setPassword('');
      onAuthenticated?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر إتمام العملية.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSaved(false);
    const validation = validateProfileInput({
      name: profileName,
      phone: profilePhone,
      governorate: profileGovernorate,
      center: profileCenter,
      address: profileAddress,
    });
    if (!validation.valid) {
      setProfileError(validation.error || 'بيانات غير مكتملة.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateAccount({
        name: profileName,
        storeName: profileStoreName,
        phone: profilePhone,
        governorate: profileGovernorate,
        center: profileCenter,
        address: profileAddress,
      });
      setProfileSaved(true);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'تعذر حفظ البيانات.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);
    if (newPassword.length < 6) {
      setPasswordError('كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('كلمتا المرور غير متطابقتين.');
      return;
    }
    if (!currentPassword) {
      setPasswordError('يرجى إدخال كلمة المرور الحالية.');
      return;
    }
    setSavingPassword(true);
    try {
      await updateAccount({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSaved(true);
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : 'تعذر تغيير كلمة المرور.'
      );
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="حساب المستخدم"
    >
      <div className="bg-white border border-stone-200 rounded-2xl max-w-md w-full overflow-hidden my-auto max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-stone-900">
              {user
                ? 'حسابي وطلباتي'
                : mode === 'login'
                  ? 'تسجيل الدخول'
                  : mode === 'register'
                    ? 'إنشاء الحساب'
                    : 'استعادة كلمة المرور'}
            </h2>
            {!user && settings?.storeName && (
              <p className="text-xs text-stone-500 mt-0.5 truncate">
                {settings.storeName}
              </p>
            )}
          </div>
          {user && (
            <button
              type="button"
              onClick={() => setIsAuthOpen(false)}
              aria-label="إغلاق نافذة الحساب"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-stone-500 hover:text-stone-900 hover:bg-stone-100"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {user ? (
          <>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-emerald-900 text-white flex items-center justify-center shrink-0">
                    <UserIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-stone-900 truncate">
                      {user.name}
                    </p>
                    <p className="text-xs text-stone-500 truncate">
                      {user.storeName || user.phone || ''} ·{' '}
                      {getRoleLabel(user.role)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className={`py-2 text-xs font-bold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 ${
                    tab === 'profile'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <UserIcon className="w-3.5 h-3.5" />
                  بياناتي
                </button>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className={`py-2 text-xs font-bold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 ${
                    tab === 'orders'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  طلباتي
                </button>
              </div>

              {tab === 'profile' ? (
                <div className="space-y-5">
                  <form onSubmit={handleSaveProfile} className="space-y-3">
                    <div>
                      <label htmlFor="acc-name" className={labelClass}>
                        الاسم
                      </label>
                      <input
                        id="acc-name"
                        type="text"
                        required
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="acc-store" className={labelClass}>
                        اسم المحل
                      </label>
                      <input
                        id="acc-store"
                        type="text"
                        value={profileStoreName}
                        onChange={(e) => setProfileStoreName(e.target.value)}
                        placeholder="اسم المحل (اختياري)"
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="acc-phone" className={labelClass}>
                        رقم الهاتف
                      </label>
                      <input
                        id="acc-phone"
                        type="tel"
                        required
                        inputMode="numeric"
                        maxLength={11}
                        value={profilePhone}
                        onChange={(e) =>
                          setProfilePhone(
                            e.target.value.replace(/[^\d]/g, '').slice(0, 11)
                          )
                        }
                        placeholder="11 رقماً — 01012345678"
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="acc-gov" className={labelClass}>
                        المحافظة
                      </label>
                      <select
                        id="acc-gov"
                        required
                        value={profileGovernorate}
                        onChange={(e) => {
                          setProfileGovernorate(e.target.value);
                          setProfileCenter('');
                        }}
                        className={`${fieldClass} bg-white`}
                      >
                        <option value="" disabled>
                          اختر المحافظة
                        </option>
                        {EGYPT_GOVERNORATES.map((gov) => (
                          <option key={gov.name} value={gov.name}>
                            {gov.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="acc-center" className={labelClass}>
                        المركز
                      </label>
                      <select
                        id="acc-center"
                        required
                        value={profileCenter}
                        onChange={(e) => setProfileCenter(e.target.value)}
                        disabled={!profileGovernorate}
                        className={`${fieldClass} bg-white disabled:bg-stone-100 disabled:text-stone-400 disabled:cursor-not-allowed`}
                      >
                        <option value="" disabled>
                          {profileGovernorate
                            ? 'اختر المركز'
                            : 'اختر المحافظة أولاً'}
                        </option>
                        {centersOf(profileGovernorate).map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="acc-address" className={labelClass}>
                        عنوان التوصيل
                      </label>
                      <input
                        id="acc-address"
                        type="text"
                        required
                        value={profileAddress}
                        onChange={(e) => setProfileAddress(e.target.value)}
                        placeholder="الشارع، رقم المبنى، علامة مميزة"
                        className={fieldClass}
                      />
                    </div>

                    {profileError && (
                      <p
                        role="alert"
                        className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
                      >
                        {profileError}
                      </p>
                    )}
                    {profileSaved && (
                      <p
                        role="status"
                        className="text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2"
                      >
                        تم حفظ بيانات حسابك بنجاح.
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="w-full py-3 bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-colors inline-flex items-center justify-center gap-2"
                    >
                      <Save className="w-4 h-4" />
                      <span>
                        {savingProfile ? 'جاري الحفظ...' : 'حفظ البيانات'}
                      </span>
                    </button>
                  </form>

                  <form
                    onSubmit={handleChangePassword}
                    className="space-y-3 pt-4 border-t border-stone-200"
                  >
                    <p className="text-sm font-bold text-stone-800 flex items-center gap-1.5">
                      <KeyRound className="w-4 h-4 text-emerald-800" />
                      <span>تغيير كلمة المرور</span>
                    </p>
                    <div>
                      <label
                        htmlFor="acc-current-password"
                        className={labelClass}
                      >
                        كلمة المرور الحالية
                      </label>
                      <input
                        id="acc-current-password"
                        type="password"
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="acc-new-password" className={labelClass}>
                        كلمة المرور الجديدة
                      </label>
                      <input
                        id="acc-new-password"
                        type="password"
                        autoComplete="new-password"
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="6 أحرف على الأقل"
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="acc-confirm-password"
                        className={labelClass}
                      >
                        تأكيد كلمة المرور الجديدة
                      </label>
                      <input
                        id="acc-confirm-password"
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className={fieldClass}
                      />
                    </div>

                    {passwordError && (
                      <p
                        role="alert"
                        className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
                      >
                        {passwordError}
                      </p>
                    )}
                    {passwordSaved && (
                      <p
                        role="status"
                        className="text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2"
                      >
                        تم تغيير كلمة المرور بنجاح.
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="w-full py-3 bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-colors"
                    >
                      {savingPassword
                        ? 'جاري التغيير...'
                        : 'تغيير كلمة المرور'}
                    </button>
                  </form>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <h3 className="text-sm font-bold text-stone-800 flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-emerald-800" />
                    <span>طلباتي السابقة</span>
                  </h3>

                  {loadingOrders ? (
                    <p className="text-xs text-stone-500 py-4 text-center">
                      جاري تحميل الطلبات...
                    </p>
                  ) : myOrders.length === 0 ? (
                    <p className="text-xs text-stone-500 py-4 text-center bg-stone-50 rounded-xl border border-stone-200">
                      لم تقم بإجراء أي طلبات بعد.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {myOrders.map((ord) => {
                        const itemCount =
                          ord.items?.reduce(
                            (sum, it) => sum + Number(it.quantity || 0),
                            0
                          ) ?? 0;
                        const created = ord.createdAt
                          ? new Date(ord.createdAt)
                          : null;
                        const createdLabel =
                          created && !Number.isNaN(created.getTime())
                            ? created.toLocaleDateString('ar-EG', {
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric',
                              })
                            : '';
                        return (
                          <div
                            key={ord.id}
                            className="p-3 rounded-xl border border-stone-200 text-xs space-y-1.5"
                          >
                            <div className="flex items-center justify-between font-bold">
                              <span className="font-mono-nums text-stone-900">
                                {ord.orderNumber}
                              </span>
                              <span className="text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                                {getOrderStatusLabel(ord.status)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-stone-600">
                              <span>الدفع عند الاستلام</span>
                              <span className="font-mono-nums font-bold text-stone-900">
                                {formatCurrency(ord.totalAmount, currency)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-stone-500">
                              <span>{createdLabel || '—'}</span>
                              <span>
                                {itemCount > 0 ? `${itemCount} قطعة` : '—'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-stone-200 p-4 shrink-0 bg-white">
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  // تبقى نافذة الدخول مفتوحة بعد الخروج حتى يبدأ المستخدم من صفحة الدخول
                  setMode('login');
                  setIdentifier('');
                  setPassword('');
                }}
                className="w-full py-3 px-4 text-sm font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors inline-flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </>
        ) : (
          <div className="p-6 space-y-4 flex-1 overflow-y-auto">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-center space-y-1">
              <p className="text-sm font-extrabold text-emerald-950">
                أهلاً بك في {settings?.storeName || 'متجر الحمد'}
              </p>
              <p className="text-xs text-emerald-800 leading-relaxed">
                سجّل الدخول أو أنشئ حساباً جديداً للبدء في الشراء. تُستخدم بيانات
                حسابك تلقائياً لإتمام طلباتك.
              </p>
            </div>

            <div
              className={`grid grid-cols-2 gap-1 p-1 bg-stone-100 rounded-xl ${
                mode === 'forgot' ? 'hidden' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                  setForgotSent(false);
                }}
                className={`py-2 text-xs font-bold rounded-lg transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg(null);
                  setForgotSent(false);
                }}
                className={`py-2 text-xs font-bold rounded-lg transition-colors ${
                  mode === 'register'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                إنشاء حساب
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'register' ? (
                <>
                  <div>
                    <label htmlFor="auth-name" className={labelClass}>
                      إسم العميل
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="الاسم الثلاثي"
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-store" className={labelClass}>
                      اسم المحل
                    </label>
                    <input
                      id="auth-store"
                      type="text"
                      required
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      placeholder="اسم المحل"
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-password" className={labelClass}>
                      رقم السري
                    </label>
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="6 أحرف على الأقل"
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-phone" className={labelClass}>
                      رقم الهاتف
                    </label>
                    <input
                      id="auth-phone"
                      type="tel"
                      required
                      inputMode="numeric"
                      maxLength={11}
                      value={phone}
                      onChange={(e) =>
                        setPhone(e.target.value.replace(/[^\d]/g, '').slice(0, 11))
                      }
                      placeholder="11 رقماً — 01012345678"
                      className={fieldClass}
                    />
                    <p className="mt-1 text-[11px] text-stone-500">
                      يجب أن يتكون رقم الهاتف من 11 رقماً بالضبط.
                    </p>
                  </div>
                  <div>
                    <label htmlFor="auth-gov" className={labelClass}>
                      المحافظة
                    </label>
                    <select
                      id="auth-gov"
                      required
                      value={governorate}
                      onChange={(e) => {
                        setGovernorate(e.target.value);
                        setCenter('');
                      }}
                      className={`${fieldClass} bg-white`}
                    >
                      <option value="" disabled>
                        اختر المحافظة
                      </option>
                      {EGYPT_GOVERNORATES.map((gov) => (
                        <option key={gov.name} value={gov.name}>
                          {gov.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="auth-center" className={labelClass}>
                      المركز
                    </label>
                    <select
                      id="auth-center"
                      required
                      value={center}
                      onChange={(e) => setCenter(e.target.value)}
                      disabled={!governorate}
                      className={`${fieldClass} bg-white disabled:bg-stone-100 disabled:text-stone-400 disabled:cursor-not-allowed`}
                    >
                      <option value="" disabled>
                        {governorate ? 'اختر المركز' : 'اختر المحافظة أولاً'}
                      </option>
                      {centersOf(governorate).map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="auth-address" className={labelClass}>
                      عنوان المحل
                    </label>
                    <input
                      id="auth-address"
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="الشارع، رقم المحل"
                      className={fieldClass}
                    />
                  </div>
                </>
              ) : mode === 'forgot' ? (
                <>
                  {forgotSent ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center space-y-2">
                      <CheckCircle2 className="w-9 h-9 text-emerald-700 mx-auto" />
                      <p className="text-sm font-extrabold text-emerald-950">
                        تم إرسال طلبك بنجاح
                      </p>
                      <p
                        role="status"
                        className="text-sm font-bold text-emerald-800 leading-relaxed"
                      >
                        {forgotMessage}
                      </p>
                      <p className="text-[11px] text-emerald-700/80">
                        سيتم التواصل معك على رقم الهاتف أو البريد الذي أدخلته.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('login');
                          setForgotSent(false);
                          setErrorMsg(null);
                        }}
                        className="mt-1 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-900 hover:text-emerald-700"
                      >
                        <ArrowRight className="w-4 h-4" />
                        <span>رجوع لتسجيل الدخول</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 space-y-1">
                        <p className="text-xs font-extrabold text-amber-950">
                          أدخل رقم الهاتف المسجل أو البريد الإلكتروني
                        </p>
                        <p className="text-[11px] text-amber-800 leading-relaxed">
                          سيرسل طلبك إلى الدعم لمساعدتك في استعادة كلمة المرور.
                        </p>
                      </div>
                      <div>
                        <label htmlFor="auth-forgot" className={labelClass}>
                          رقم الهاتف المسجل أو البريد الإلكتروني
                        </label>
                        <input
                          id="auth-forgot"
                          type="text"
                          required
                          autoFocus
                          autoComplete="off"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="01012345678 أو name@example.com"
                          className={fieldClass}
                        />
                      </div>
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
                        disabled={submitting}
                        className="w-full py-3 bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-colors"
                      >
                        {submitting ? 'جاري الإرسال...' : 'إرسال الطلب'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('login');
                          setErrorMsg(null);
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-bold text-stone-600 hover:text-stone-900"
                      >
                        <ArrowRight className="w-4 h-4" />
                        <span>رجوع لتسجيل الدخول</span>
                      </button>
                    </>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <label htmlFor="auth-identifier" className={labelClass}>
                      رقم الهاتف أو البريد الإلكتروني
                    </label>
                    <input
                      id="auth-identifier"
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="01012345678"
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-login-password" className={labelClass}>
                      رقم السري
                    </label>
                    <input
                      id="auth-login-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="كلمة المرور"
                      className={fieldClass}
                    />
                  </div>
                  <label
                    htmlFor="auth-remember"
                    className="flex items-center gap-2 cursor-pointer select-none rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5"
                  >
                    <input
                      id="auth-remember"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 accent-emerald-800 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-stone-700">
                      تذكرني
                    </span>
                    <span className="text-[11px] text-stone-500">
                      — أبقى مسجلاً للدخول في المرة القادمة
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setErrorMsg(null);
                      setForgotSent(false);
                      // لا نعبّئ بيانات الدخول السابقة؛ يكتب المستخدم الرقم أو البريد يدوياً
                      setIdentifier('');
                    }}
                    className="self-start text-xs font-bold text-emerald-800 hover:text-emerald-600 underline underline-offset-2"
                  >
                    نسيت كلمة المرور؟
                  </button>
                </>
              )}

              {mode !== 'forgot' && errorMsg && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
                >
                  {errorMsg}
                </p>
              )}

              {mode !== 'forgot' && (
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-colors"
                >
                  {submitting
                    ? 'يرجى الانتظار...'
                    : mode === 'login'
                      ? 'دخول'
                      : 'إنشاء الحساب'}
                </button>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

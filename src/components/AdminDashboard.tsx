import {
  ArrowRight,
  BarChart3,
  Bell,
  Image as ImageIcon,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingCart,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useStore } from '../context/StoreContext';
import type {
  AdminOverviewStats,
  AdminUserRecord,
  OrderRecord,
  SliderImage,
  SupportMessageRecord,
} from '../types/store';
import {
  CALL_SCHEDULE_SUBJECT,
  formatCurrency,
  getOrderStatusLabel,
  PASSWORD_RESET_SUBJECT,
} from '../utils/storeLogic';
import {
  AdminOrdersPanel,
  AdminProductsPanel,
} from './admin/AdminCatalogAndOrders';
import { AdminReportsPanel } from './admin/AdminReports';
import {
  AdminManagersPanel,
  AdminSettingsPanel,
  AdminSlidersPanel,
  AdminSupportPanel,
  AdminUsersPanel,
} from './admin/AdminUsersSupportAndSite';

type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'users'
  | 'support'
  | 'reports'
  | 'admins'
  | 'settings'
  | 'social'
  | 'sliders';

const MENU_ITEMS: {
  id: AdminTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'لوحة البيانات والإحصائيات', icon: BarChart3 },
  { id: 'products', label: 'إدارة المنتجات', icon: Package },
  { id: 'orders', label: 'إدارة الطلبات', icon: ShoppingCart },
  { id: 'users', label: 'إدارة المستخدمين', icon: Users },
  { id: 'support', label: 'إدارة الدعم', icon: MessageSquare },
  { id: 'reports', label: 'التقارير وتصدير البيانات', icon: BarChart3 },
  { id: 'admins', label: 'إضافة مديرين', icon: UserPlus },
  { id: 'settings', label: 'إعدادات المتجر', icon: Settings },
  { id: 'social', label: 'روابط التواصل الاجتماعي', icon: Share2 },
  { id: 'sliders', label: 'إدارة صور السلايدر', icon: ImageIcon },
];

export function AdminDashboard() {
  const {
    user,
    token,
    settings,
    categories,
    products,
    refreshStorefront,
    loginWithPassword,
    logout,
    showToast,
  } = useStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  // تنبيه المخزون: يُضيء الجرس عند وصول أي منتج إلى 5 أو أقل،
  // سواء كانت الكمية كراتين أو قطع/زجاجات (الوحدة لا تؤثر على الحد).
  const lowStockProducts = useMemo(
    () => products.filter((p) => Number(p.stock) <= 5),
    [products]
  );
  const lowStockCount = lowStockProducts.length;

  // Admin Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginErr, setLoginErr] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  // Admin Data
  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [ordersList, setOrdersList] = useState<OrderRecord[]>([]);
  const [usersList, setUsersList] = useState<AdminUserRecord[]>([]);
  const [supportList, setSupportList] = useState<SupportMessageRecord[]>([]);
  const [adminSliders, setAdminSliders] = useState<SliderImage[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(false);

  const isAuthorized =
    Boolean(user) && (user?.role === 'admin' || user?.role === 'manager');
  const currency = settings?.currency || 'ج.م';

  // فصل طلبات استعادة كلمة المرور عن رسائل الدعم العادية
  const passwordResetRequests = useMemo(
    () => supportList.filter((s) => s.name === PASSWORD_RESET_SUBJECT),
    [supportList]
  );
  const supportOnlyList = useMemo(
    () =>
      supportList.filter(
        (s) =>
          s.name !== PASSWORD_RESET_SUBJECT &&
          s.name !== CALL_SCHEDULE_SUBJECT
      ),
    [supportList]
  );

  const loadAdminData = useCallback(async () => {
    if (!token || !isAuthorized) return;
    setLoadingAdmin(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [ov, ord, usr, sup, sld] = await Promise.all([
        fetch('/api/admin/overview', { headers }).then((r) =>
          r.ok ? r.json() : null
        ),
        fetch('/api/admin/orders', { headers }).then((r) =>
          r.ok ? r.json() : []
        ),
        fetch('/api/admin/users', { headers }).then((r) =>
          r.ok ? r.json() : []
        ),
        fetch('/api/admin/support', { headers }).then((r) =>
          r.ok ? r.json() : []
        ),
        fetch('/api/admin/sliders', { headers }).then((r) =>
          r.ok ? r.json() : []
        ),
      ]);
      if (ov) setOverview(ov);
      setOrdersList(Array.isArray(ord) ? ord : []);
      setUsersList(Array.isArray(usr) ? usr : []);
      setSupportList(Array.isArray(sup) ? sup : []);
      setAdminSliders(Array.isArray(sld) ? sld : []);
    } finally {
      setLoadingAdmin(false);
    }
  }, [token, isAuthorized]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleRefreshAll = async () => {
    await Promise.all([refreshStorefront(), loadAdminData()]);
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErr(null);
    setLoginBusy(true);
    try {
      const logged = await loginWithPassword(loginEmail, loginPass);
      if (logged.role !== 'admin' && logged.role !== 'manager') {
        setLoginErr('هذا الحساب لا يملك صلاحيات لوحة التحكم.');
      }
    } catch (err) {
      setLoginErr(err instanceof Error ? err.message : 'فشل تسجيل الدخول.');
    } finally {
      setLoginBusy(false);
    }
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4">
        <div className="bg-white border border-stone-200 rounded-2xl max-w-md w-full p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-emerald-950">
            <ShieldCheck className="w-6 h-6" />
            <h1 className="text-xl font-extrabold">لوحة تحكم الإدارة</h1>
          </div>

          <p className="text-sm text-stone-600">
            سجل الدخول بحساب المدير للوصول إلى إدارة المنتجات والطلبات
            والإحصائيات.
          </p>

          {user && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between">
              <span>أنت مسجل حالياً كعميل ({user.email})</span>
              <button
                type="button"
                onClick={logout}
                className="font-bold underline"
              >
                تسجيل خروج
              </button>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-3">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-bold text-stone-700 mb-1"
              >
                البريد الإلكتروني للمدير
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@alhamd.store"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="admin-pass"
                className="block text-xs font-bold text-stone-700 mb-1"
              >
                كلمة المرور
              </label>
              <input
                id="admin-pass"
                type="password"
                required
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg"
              />
            </div>

            {loginErr && (
              <p
                role="alert"
                className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
              >
                {loginErr}
              </p>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full py-3 bg-emerald-900 hover:bg-emerald-800 text-white text-sm font-bold rounded-xl transition-colors"
            >
              {loginBusy ? 'جاري التحقق...' : 'دخول لوحة التحكم'}
            </button>
          </form>

        </div>
      </div>
    );
  }

  const currentMenu = MENU_ITEMS.find((m) => m.id === activeTab);

  return (
    <div className="min-h-screen bg-[#F6F6F3] flex flex-col">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-stone-200 h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="فتح قائمة لوحة التحكم"
            className="lg:hidden p-2 rounded-lg text-stone-700 hover:bg-stone-100"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="text-base sm:text-lg font-extrabold text-emerald-950 whitespace-nowrap">
            لوحة تحكم · {settings?.storeName || 'الحمد جملة و تجزئة'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotificationsOpen((open) => !open);
                if (!notificationsOpen) void refreshStorefront();
              }}
              aria-label={
                lowStockCount > 0
                  ? `الإشعارات: ${lowStockCount} منتجات منخفضة المخزون`
                  : 'الإشعارات: لا توجد تنبيهات'
              }
              aria-expanded={notificationsOpen}
              className={`relative p-2 rounded-lg transition-colors ${
                lowStockCount > 0
                  ? 'text-rose-600 bg-rose-50 hover:bg-rose-100'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <Bell className="w-4 h-4" />
              {lowStockCount > 0 && (
                <span className="absolute -top-1 -left-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono-nums flex items-center justify-center animate-pulse">
                  {lowStockCount > 9 ? '9+' : lowStockCount}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="absolute left-0 top-full mt-2 w-72 max-w-[calc(100vw-2rem)] bg-white border border-stone-200 rounded-xl shadow-xl z-40 overflow-hidden">
                <div className="px-4 py-3 border-b border-stone-200 flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-stone-900">
                    تنبيهات المخزون
                  </span>
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen(false)}
                    aria-label="إغلاق الإشعارات"
                    className="p-1 rounded-lg text-stone-500 hover:bg-stone-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {lowStockCount === 0 ? (
                  <p className="p-4 text-xs text-stone-500">
                    لا توجد منتجات وصلت إلى حد المخزون (5 أو أقل).
                  </p>
                ) : (
                  <ul className="max-h-72 overflow-y-auto divide-y divide-stone-100">
                    {lowStockProducts.map((p) => (
                      <li
                        key={p.id}
                        className="px-4 py-2.5 flex items-center justify-between gap-3"
                      >
                        <span className="text-xs font-bold text-stone-800 truncate">
                          {p.name}
                        </span>
                        <span className="text-xs font-extrabold text-rose-700 font-mono-nums whitespace-nowrap">
                          المخزون: {p.stock}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('products');
                    setNotificationsOpen(false);
                  }}
                  className="w-full px-4 py-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-50 border-t border-stone-200"
                >
                  عرض إدارة المنتجات
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={logout}
            aria-label="تسجيل خروج الإدارة"
            className="p-2 text-rose-700 hover:bg-rose-50 rounded-lg"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto flex gap-6 p-4 sm:p-6">
        {/* Right-Side Menu (Desktop Sidebar in RTL) */}
        <aside
          aria-label="قائمة لوحة التحكم"
          className="hidden lg:block w-64 shrink-0"
        >
          <nav className="bg-white border border-stone-200 rounded-2xl p-2.5 space-y-1 sticky top-22">
            {MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-colors text-right ${
                    active
                      ? 'bg-emerald-900 text-white'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Mobile Right-Side Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 bg-black/50 flex justify-start">
            <div className="bg-white w-72 h-full p-4 flex flex-col border-l border-stone-200">
              <div className="flex items-center justify-between pb-3 border-b border-stone-200 mb-3">
                <span className="font-extrabold text-emerald-950">
                  أقسام لوحة التحكم
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="إغلاق القائمة"
                  className="p-1.5 rounded-lg hover:bg-stone-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1 overflow-y-auto">
                {MENU_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3.5 py-3 text-sm font-bold rounded-xl text-right ${
                        active
                          ? 'bg-emerald-900 text-white'
                          : 'text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 space-y-5">
          {/* Mandatory Top Back Button when entering any sub-section */}
          {activeTab !== 'overview' && (
            <div className="bg-white border border-stone-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-bold text-white bg-emerald-900 hover:bg-emerald-800 rounded-xl transition-colors"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>رجوع</span>
                </button>
                <h1 className="text-base sm:text-lg font-extrabold text-stone-900">
                  {currentMenu?.label}
                </h1>
              </div>
            </div>
          )}

          {/* Overview / Stats Home Page */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900">
                    لوحة البيانات والإحصائيات
                  </h1>
                  <p className="text-xs sm:text-sm text-stone-500">
                    ملخص المبيعات والطلبات والمنتجات ورسائل العملاء المباشرة
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRefreshAll}
                  className="px-4 py-2 text-xs font-bold bg-white border border-stone-200 rounded-xl hover:bg-stone-50"
                >
                  {loadingAdmin ? 'جاري التحديث...' : 'تحديث البيانات'}
                </button>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-white border border-stone-200 rounded-2xl p-5">
                  <p className="text-xs font-bold text-stone-500">
                    إجمالي المبيعات
                  </p>
                  <p className="mt-2 text-2xl font-extrabold font-mono-nums text-emerald-950">
                    {overview ? formatCurrency(overview.totalRevenue, currency) : '—'}
                  </p>
                </div>
                <div className="bg-white border border-stone-200 rounded-2xl p-5">
                  <p className="text-xs font-bold text-stone-500">
                    إجمالي الطلبات
                  </p>
                  <p className="mt-2 text-2xl font-extrabold font-mono-nums text-stone-900">
                    {overview ? overview.totalOrders : '—'}
                  </p>
                  <p className="mt-1 text-xs text-amber-700 font-semibold font-mono-nums">
                    قيد المراجعة: {overview ? overview.pendingOrders : '—'}
                  </p>
                </div>
                <div className="bg-white border border-stone-200 rounded-2xl p-5">
                  <p className="text-xs font-bold text-stone-500">
                    المنتجات المسجلة
                  </p>
                  <p className="mt-2 text-2xl font-extrabold font-mono-nums text-stone-900">
                    {overview ? overview.totalProducts : products.length}
                  </p>
                </div>
                <div className="bg-white border border-stone-200 rounded-2xl p-5">
                  <p className="text-xs font-bold text-stone-500">
                    المستخدمون المسجلون
                  </p>
                  <p className="mt-2 text-2xl font-extrabold font-mono-nums text-stone-900">
                    {overview ? overview.totalUsers : '—'}
                  </p>
                </div>
                <div className="bg-white border border-stone-200 rounded-2xl p-5">
                  <p className="text-xs font-bold text-stone-500">
                    رسائل الدعم الجديدة
                  </p>
                  <p className="mt-2 text-2xl font-extrabold font-mono-nums text-emerald-900">
                    {overview ? overview.unreadSupport : '—'}
                  </p>
                </div>
              </div>

              {/* ملخص تقارير الطلبات */}
              <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-extrabold text-stone-900">تقارير الطلبات</h2>
                  <button type="button" onClick={() => setActiveTab('reports')} className="text-xs font-bold text-emerald-900 hover:underline">
                    عرض التقارير الكاملة
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-stone-50 border border-stone-200 p-4">
                    <p className="text-xs font-bold text-stone-500">إجمالي الطلبات</p>
                    <p className="mt-1 text-xl font-extrabold font-mono-nums text-stone-900">{ordersList.length || (overview?.totalOrders ?? 0)}</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4">
                    <p className="text-xs font-bold text-emerald-800">منتهية (تم التوصيل)</p>
                    <p className="mt-1 text-xl font-extrabold font-mono-nums text-emerald-900">{ordersList.filter((o) => o.status === 'delivered' || o.status === 'completed').length}</p>
                  </div>
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-4">
                    <p className="text-xs font-bold text-rose-700">ملغاة</p>
                    <p className="mt-1 text-xl font-extrabold font-mono-nums text-rose-800">{ordersList.filter((o) => o.status === 'cancelled').length}</p>
                  </div>
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
                    <p className="text-xs font-bold text-amber-800">قيد التنفيذ</p>
                    <p className="mt-1 text-xl font-extrabold font-mono-nums text-amber-900">{ordersList.filter((o) => !['delivered','completed','cancelled'].includes(o.status)).length}</p>
                  </div>
                </div>
                <p className="text-[11px] text-stone-500">* تفاصيل الطلبات الملغاة/المنتهية مع تواريخ طلب العميل متاحة في تبويب «التقارير وتصدير البيانات».</p>
              </div>

              {/* Quick Section Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {MENU_ITEMS.filter((m) => m.id !== 'overview').map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className="bg-white border border-stone-200 hover:border-emerald-800 rounded-xl p-4 flex items-center gap-3 text-right transition-colors"
                    >
                      <Icon className="w-5 h-5 text-emerald-900 shrink-0" />
                      <span className="text-xs sm:text-sm font-bold text-stone-900">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Recent Orders Table */}
              <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-stone-900">
                    أحدث الطلبات
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="text-xs font-bold text-emerald-900 hover:underline"
                  >
                    عرض الكل
                  </button>
                </div>
                {(!overview?.recentOrders ||
                  overview.recentOrders.length === 0) ? (
                  <p className="p-6 text-center text-sm text-stone-500">
                    لا توجد طلبات حتى الآن.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-sm">
                      <thead className="bg-stone-50 text-xs text-stone-500 border-b border-stone-200">
                        <tr>
                          <th className="py-3 px-4">رقم الطلب</th>
                          <th className="py-3 px-4">العميل</th>
                          <th className="py-3 px-4">الإجمالي</th>
                          <th className="py-3 px-4">الحالة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {overview.recentOrders.map((o) => (
                          <tr
                            key={o.id}
                            onClick={() => setActiveTab('orders')}
                            className="cursor-pointer hover:bg-stone-50"
                            title="اضغط لعرض تفاصيل الفاتورة"
                          >
                            <td className="py-3 px-4 font-mono-nums font-bold">
                              {o.orderNumber}
                            </td>
                            <td className="py-3 px-4">{o.customerName}</td>
                            <td className="py-3 px-4 font-mono-nums font-bold text-emerald-950">
                              {formatCurrency(o.totalAmount, currency)}
                            </td>
                            <td className="py-3 px-4 text-xs font-semibold">
                              {getOrderStatusLabel(o.status)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'products' && token && (
            <AdminProductsPanel
              token={token}
              products={products}
              categories={categories}
              currency={currency}
              onRefresh={handleRefreshAll}
              onToast={showToast}
            />
          )}

          {activeTab === 'orders' && token && (
            <AdminOrdersPanel
              token={token}
              orders={ordersList}
              currency={currency}
              onReloadOrders={handleRefreshAll}
              onToast={showToast}
            />
          )}

          {activeTab === 'users' && token && (
            <AdminUsersPanel
              token={token}
              usersList={usersList}
              resetRequests={passwordResetRequests}
              onReload={loadAdminData}
              onToast={showToast}
            />
          )}

          {activeTab === 'support' && token && (
            <AdminSupportPanel
              token={token}
              supportMessages={supportOnlyList}
              onReload={loadAdminData}
              onToast={showToast}
            />
          )}

          {activeTab === 'reports' && token && (
            <AdminReportsPanel
              token={token}
              orders={ordersList}
              users={usersList}
              products={products}
              currency={currency}
              onReload={handleRefreshAll}
              onToast={showToast}
            />
          )}

          {activeTab === 'admins' && token && (
            <AdminManagersPanel
              token={token}
              usersList={usersList}
              onReload={loadAdminData}
              onToast={showToast}
            />
          )}

          {activeTab === 'settings' && token && (
            <AdminSettingsPanel
              token={token}
              settings={settings}
              mode="settings"
              onReload={handleRefreshAll}
              onToast={showToast}
            />
          )}

          {activeTab === 'social' && token && (
            <AdminSettingsPanel
              token={token}
              settings={settings}
              mode="social"
              onReload={handleRefreshAll}
              onToast={showToast}
            />
          )}

          {activeTab === 'sliders' && token && (
            <AdminSlidersPanel
              token={token}
              sliders={adminSliders}
              onReload={handleRefreshAll}
              onToast={showToast}
            />
          )}
        </main>
      </div>
    </div>
  );
}

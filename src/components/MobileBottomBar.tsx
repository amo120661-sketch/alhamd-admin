import {
  Home,
  LayoutGrid,
  Package,
  ShoppingBag,
  Tag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';

export type MobileTab = 'home' | 'categories' | 'cart' | 'offers' | 'orders';

interface MobileBottomBarProps {
  activeTab: MobileTab;
  onTabChange: (tab: MobileTab) => void;
  onNavigateHome: () => void;
  onNavigateCategories: () => void;
}

export function MobileBottomBar({
  activeTab,
  onTabChange,
  onNavigateHome,
  onNavigateCategories,
}: MobileBottomBarProps) {
  const { totals, setIsCartOpen, setIsOffersOpen, openAuth } = useStore();

  const base =
    'flex flex-col items-center justify-center gap-1 py-1.5 rounded-lg transition-colors';

  const tabClass = (tab: MobileTab) =>
    `${base} ${
      activeTab === tab
        ? 'text-emerald-700 bg-emerald-50'
        : 'text-stone-700 hover:text-emerald-900'
    }`;

  const go = (tab: MobileTab, action: () => void) => {
    onTabChange(tab);
    action();
  };

  return (
    <nav
      aria-label="شريط التنقل السريع للهاتف"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-stone-200 h-16 px-1 grid grid-cols-5 items-center"
    >
      <button
        type="button"
        onClick={() => go('home', onNavigateHome)}
        aria-current={activeTab === 'home' ? 'page' : undefined}
        className={tabClass('home')}
      >
        <Home className="w-5 h-5" />
        <span className="text-[10px] font-bold">الرئيسية</span>
      </button>

      <button
        type="button"
        onClick={() => go('categories', onNavigateCategories)}
        aria-current={activeTab === 'categories' ? 'page' : undefined}
        className={tabClass('categories')}
      >
        <LayoutGrid className="w-5 h-5" />
        <span className="text-[10px] font-bold">الأقسام</span>
      </button>

      {/* سلة المشتريات في المنتصف تماماً */}
      <button
        type="button"
        onClick={() => go('cart', () => setIsCartOpen(true))}
        aria-current={activeTab === 'cart' ? 'page' : undefined}
        className="relative flex flex-col items-center justify-center gap-1 py-1.5"
      >
        <span
          className={`absolute -top-3 w-12 h-12 rounded-full text-white shadow-lg border-4 border-white flex items-center justify-center transition-colors ${
            activeTab === 'cart' ? 'bg-emerald-700' : 'bg-emerald-900'
          }`}
        >
          <ShoppingBag className="w-5 h-5" />
        </span>
        <span
          className={`text-[9px] leading-none font-bold font-mono-nums mt-7 whitespace-nowrap ${
            activeTab === 'cart' ? 'text-emerald-700' : 'text-emerald-900'
          }`}
        >
          سلة المشتريات ({totals.itemCount})
        </span>
      </button>

      <button
        type="button"
        onClick={() => go('offers', () => setIsOffersOpen(true))}
        aria-current={activeTab === 'offers' ? 'page' : undefined}
        className={tabClass('offers')}
      >
        <Tag className="w-5 h-5" />
        <span className="text-[10px] font-bold">العروض</span>
      </button>

      <button
        type="button"
        onClick={() => go('orders', () => openAuth('orders'))}
        aria-current={activeTab === 'orders' ? 'page' : undefined}
        className={tabClass('orders')}
      >
        <Package className="w-5 h-5" />
        <span className="text-[10px] font-bold">طلباتي</span>
      </button>
    </nav>
  );
}

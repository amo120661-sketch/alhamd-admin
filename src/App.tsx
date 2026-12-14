import { CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { CartBar } from './components/CartBar';
import { CheckoutModal } from './components/CheckoutModal';
import { EntryAnimation } from './components/EntryAnimation';
import { Footer } from './components/Footer';
import { SupportWidget } from './components/SupportWidget';
import {
  MobileBottomBar,
  type MobileTab,
} from './components/MobileBottomBar';
import { Navbar } from './components/Navbar';
import { OffersDrawer } from './components/OffersDrawer';
import { OrderResultModal } from './components/OrderResultModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { StorefrontHome } from './components/StorefrontHome';
import { StoreProvider, useStore } from './context/StoreContext';

function AppShell() {
  const { toastMessage, authReady, user, setIsAuthOpen } = useStore();
  const [showEntry, setShowEntry] = useState(true);
  const [activeTab, setActiveTab] = useState<MobileTab>('home');

  // عند الدخول للمتجر: صفحة البداية هي تسجيل الدخول / إنشاء حساب
  useEffect(() => {
    if (showEntry || !authReady) return;
    if (!user) setIsAuthOpen(true);
  }, [showEntry, authReady, user, setIsAuthOpen]);

  // مزامنة التبويب النشط مع أحداث التنقل من داخل الواجهة
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (detail === 'home' || detail === 'categories') {
        setActiveTab(detail);
      }
    };
    window.addEventListener('alhamd:tab', handler);
    return () => window.removeEventListener('alhamd:tab', handler);
  }, []);

  // الانتقال فوري (بدون تمرير سلس) حتى لا يحدث صعود وهبوط
  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'auto' });
  };

  const goHome = () => {
    setActiveTab('home');
    // إعادة الرئيسية لعرض الأقسام ثم الانتقال لأعلى فوراً
    window.dispatchEvent(new Event('alhamd:show-home'));
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const goToCategories = () => {
    setActiveTab('categories');
    window.dispatchEvent(new Event('alhamd:show-categories'));
    // الانتقال بعد إعادة الرسم مباشرة (فوري بلا تمرير سلس)
    window.requestAnimationFrame(() => scrollToSection('categories-section'));
  };

  const goToCategoriesAfterAuth = () => {
    goToCategories();
  };

  return (
    <div dir="rtl" className="min-h-screen flex flex-col bg-[#F5F6F8] text-stone-900">
      {showEntry && <EntryAnimation onDone={() => setShowEntry(false)} />}

      <Navbar onNavigateHome={goHome} onNavigateCategories={goToCategories} />

      <div className="flex-1">
        <StorefrontHome />
      </div>

      <Footer onScrollToSection={scrollToSection} />

      <CartBar />

      <MobileBottomBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onNavigateHome={goHome}
        onNavigateCategories={goToCategories}
      />

      <SupportWidget />
      <ProductDetailModal />
      <CartDrawer />
      <OffersDrawer />
      <CheckoutModal />
      <OrderResultModal />
      <AuthModal onAuthenticated={goToCategoriesAfterAuth} />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-44 md:bottom-32 right-4 sm:right-6 z-[60] bg-stone-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}

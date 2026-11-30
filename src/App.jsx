import React, { useState, useEffect } from 'react';
import './index.css';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import Sidebar from './components/Sidebar';
import TopHeader from './components/TopHeader';
import Dashboard from './pages/Dashboard';
import ReportsPage from './pages/ReportsPage';
import CollectionPage from './pages/CollectionPage';
import ProductionPage from './pages/ProductionPage';
import GradingPage from './pages/GradingPage';
import InventoryPage from './pages/InventoryPage';
import WitheringPage from './pages/WitheringPage';
import RollingPage from './pages/RollingPage';
import AerationPage from './pages/AerationPage';
import DryingPage from './pages/DryingPage';
import SupplierProfilePage from './pages/SupplierProfilePage';
import SupplierPaymentsPage from './pages/SupplierPaymentsPage';
import PackagingPage from './pages/PackagingPage';
import FinancePage from './pages/FinancePage';
import AdminPage from './pages/AdminPage';
import FloatingWhatsApp from './components/FloatingWhatsApp';
import { ROLES } from './data/mockData';
import { api } from './services/api';

const PAGE_ROLES = {
  dashboard: [ROLES.ADMIN, ROLES.FACTORY_MANAGER, ROLES.INVENTORY_OFFICER],
  aeration: [ROLES.FACTORY_MANAGER, ROLES.AERATION_OFFICER],
  rolling: [ROLES.FACTORY_MANAGER, ROLES.ROLLING_OFFICER, ROLES.AERATION_OFFICER],
  withering: [ROLES.FACTORY_MANAGER, ROLES.WITHERING_OFFICER, ROLES.ROLLING_OFFICER],
  drying: [ROLES.FACTORY_MANAGER, ROLES.DRYING_OFFICER, ROLES.GRADING_OFFICER],
  collection: [ROLES.ADMIN, ROLES.FACTORY_MANAGER, ROLES.COLLECTION_OFFICER, ROLES.SUPPLIER],
  production: [ROLES.ADMIN, ROLES.FACTORY_MANAGER, ROLES.WITHERING_OFFICER, ROLES.ROLLING_OFFICER, ROLES.AERATION_OFFICER, ROLES.DRYING_OFFICER, ROLES.GRADING_OFFICER, ROLES.INVENTORY_OFFICER],
  grading: [ROLES.FACTORY_MANAGER, ROLES.GRADING_OFFICER, ROLES.PACKAGING_OFFICER],
  packaging: [ROLES.FACTORY_MANAGER, ROLES.PACKAGING_OFFICER],
  inventory: [ROLES.FACTORY_MANAGER, ROLES.INVENTORY_OFFICER],
  inventory_stock: [ROLES.INVENTORY_OFFICER],
  inventory_inputs: [ROLES.INVENTORY_OFFICER],
  suppliers: [ROLES.ADMIN, ROLES.FACTORY_MANAGER, ROLES.FINANCE_OFFICER, ROLES.COLLECTION_OFFICER],
  employees: [ROLES.ADMIN, ROLES.FACTORY_MANAGER],
  finance: [ROLES.FACTORY_MANAGER, ROLES.FINANCE_OFFICER],
  reports: [ROLES.FACTORY_MANAGER, ROLES.FINANCE_OFFICER],
  admin: [ROLES.ADMIN],
  admin_schedules: [ROLES.ADMIN],
  admin_rates: [ROLES.ADMIN],
  admin_grades: [ROLES.ADMIN],
  admin_reports: [ROLES.ADMIN],
  settings: [ROLES.ADMIN],
  supplier_profile: [ROLES.SUPPLIER],
  supplier_payments: [ROLES.SUPPLIER],
};

const USER_KEY = 'teasync_user';
const PAGE_KEY = 'teasync_page';

function getStoredUser() {
  try {
    const raw = window.sessionStorage.getItem(USER_KEY);
    const token = window.sessionStorage.getItem('teasync_token');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && (token || parsed.username) ? parsed : null;
  } catch {
    return null;
  }
}

function App() {
  // Restore authenticated session across browser refresh (F5) using sessionStorage
  const [user, setUser] = useState(() => getStoredUser());
  const [view, setView] = useState(() => (getStoredUser() ? 'app' : 'landing'));
  const [currentPage, setCurrentPage] = useState(() => {
    const stored = getStoredUser();
    const saved = typeof window !== 'undefined' ? window.sessionStorage.getItem(PAGE_KEY) : null;
    if (saved && stored?.role && PAGE_ROLES[saved]?.includes(stored.role)) {
      return saved;
    }
    return 'dashboard';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('teasync_theme') || 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('teasync_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  // set landing page based on assigned user role
  const handleLogin = (loggedInUser) => {
    const roleDefaults = {
      [ROLES.ADMIN]: 'dashboard',
      [ROLES.FACTORY_MANAGER]: 'dashboard',
      [ROLES.WITHERING_OFFICER]: 'withering',
      [ROLES.ROLLING_OFFICER]: 'rolling',
      [ROLES.AERATION_OFFICER]: 'aeration',
      [ROLES.DRYING_OFFICER]: 'drying',
      [ROLES.GRADING_OFFICER]: 'grading',
      [ROLES.PACKAGING_OFFICER]: 'packaging',
      [ROLES.INVENTORY_OFFICER]: 'inventory',
      [ROLES.FINANCE_OFFICER]: 'finance',
      [ROLES.COLLECTION_OFFICER]: 'collection',
      [ROLES.SUPPLIER]: 'collection',
    };
    const defaultPage = roleDefaults[loggedInUser.role] || 'dashboard';
    window.sessionStorage.setItem(USER_KEY, JSON.stringify(loggedInUser));
    window.sessionStorage.setItem(PAGE_KEY, defaultPage);
    setUser(loggedInUser);
    setCurrentPage(defaultPage);
    setView('app');
  };

  // clear session - go back to landing page
  const handleLogout = () => {
    api.logout();
    window.sessionStorage.removeItem(USER_KEY);
    window.sessionStorage.removeItem(PAGE_KEY);
    window.sessionStorage.removeItem('teasync_admin_tab');
    setUser(null);
    setCurrentPage('dashboard');
    setView('landing');
  };

  const navigateTo = (page) => {
    window.sessionStorage.setItem(PAGE_KEY, page);
    setCurrentPage(page);
    setMobileMenuOpen(false);
  };

  // show landing page first
  if (view === 'landing') {
    return (
      <>
        <LandingPage onGetStarted={() => setView('login')} theme={theme} onToggleTheme={toggleTheme} />
        <FloatingWhatsApp />
      </>
    );
  }

  // show login page after Get Started clicked
  if (view === 'login') {
    return (
      <>
        <LoginPage onLogin={handleLogin} onBack={() => setView('landing')} theme={theme} onToggleTheme={toggleTheme} onRegister={() => setView('register')} />
        <FloatingWhatsApp />
      </>
    );
  }
  if (view === 'register') {
    return (
      <>
        <RegisterPage onBack={() => setView('login')} />
        <FloatingWhatsApp />
      </>
    );
  }

  // render view based on active tab with RBAC guard
  const renderPage = () => {
    const allowed = PAGE_ROLES[currentPage];
    if (allowed && user?.role && !allowed.includes(user.role)) {
      return (
        <div className="card" style={{ padding: 32, textAlign: 'center' }}>
          <h3 style={{ color: 'var(--red-400)', marginBottom: 8 }}>403 — Access Denied</h3>
          <p style={{ color: 'var(--text-secondary)' }}>
            Your role ({user.role}) does not have permission to access this module.
          </p>
        </div>
      );
    }

    switch (currentPage) {
      case 'dashboard':
        return <Dashboard />;
      case 'reports':
        return <ReportsPage user={user} />;
      case 'collection':
        return <CollectionPage user={user} />;
      case 'withering':
        return <WitheringPage user={user} onNavigate={navigateTo} />;
      case 'rolling':
        return <RollingPage user={user} onNavigate={navigateTo} />;
      case 'aeration':
        return <AerationPage user={user} onNavigate={navigateTo} />;
      case 'drying':
        return <DryingPage user={user} onNavigate={navigateTo} />;
      case 'supplier_profile':
        return <SupplierProfilePage user={user} onLogout={handleLogout} />;
      case 'supplier_payments':
        return <SupplierPaymentsPage user={user} />;
      case 'production':
        return <ProductionPage user={user} />;
      case 'grading':
        return <GradingPage user={user} />;
      case 'packaging':
        return <PackagingPage user={user} onNavigate={navigateTo} />;
      case 'inventory':
        return (
          <InventoryPage
            initialTab={user?.role === ROLES.INVENTORY_OFFICER ? 'overview' : 'stock'}
            singleSection={user?.role === ROLES.INVENTORY_OFFICER}
            onNavigate={navigateTo}
          />
        );
      case 'inventory_stock':
        return <InventoryPage initialTab="stock" singleSection onNavigate={navigateTo} />;
      case 'inventory_inputs':
        return <InventoryPage initialTab="inputs" singleSection onNavigate={navigateTo} />;
      case 'admin':
        return <AdminPage user={user} initialTab="users" singleSection onNavigate={navigateTo} />;
      case 'suppliers':
        return <AdminPage user={user} initialTab="suppliers" singleSection onNavigate={navigateTo} />;
      case 'employees':
        return <AdminPage user={user} initialTab="employees" singleSection onNavigate={navigateTo} />;
      case 'admin_schedules':
        return <AdminPage user={user} initialTab="schedules" singleSection onNavigate={navigateTo} />;
      case 'admin_rates':
        return <AdminPage user={user} initialTab="rates" singleSection onNavigate={navigateTo} />;
      case 'admin_grades':
        return <AdminPage user={user} initialTab="grades" singleSection onNavigate={navigateTo} />;
      case 'admin_reports':
        return <AdminPage user={user} initialTab="reports" singleSection onNavigate={navigateTo} />;
      case 'finance':
        return <FinancePage user={user} onNavigate={navigateTo} />;
      case 'settings':
        return <AdminPage user={user} initialTab="settings" singleSection onNavigate={navigateTo} />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="app-layout">
      {/* sidebar navigation */}
      <Sidebar
        currentPage={currentPage}
        onNavigate={navigateTo}
        user={user}
        onLogout={() => {
          setMobileMenuOpen(false);
          handleLogout();
        }}
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />
      <div className="main-area">
        {/* top navigation bar */}
        <TopHeader
          currentPage={currentPage}
          user={user}
          theme={theme}
          onToggleTheme={toggleTheme}
          onNavigate={navigateTo}
          onToggleMenu={() => setMobileMenuOpen(prev => !prev)}
        />
        {/* page content container */}
        <main className="page-content">
          {renderPage()}
        </main>
      </div>
      <FloatingWhatsApp />
    </div>
  );
}

export default App;

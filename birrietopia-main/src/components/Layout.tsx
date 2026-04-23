import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, ArrowLeftRight, BookOpen, BarChart2, Settings, Plus } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';

export function Layout() {
  const { t, currentBusiness, settings, switchBusiness } = useApp();
  const { isStaff } = useAuth();
  const navigate = useNavigate();

  const navItems = [
    { to: '/', icon: LayoutDashboard, label: t('dashboard') },
    { to: '/transactions', icon: ArrowLeftRight, label: t('transactions') },
    { to: '/debter', icon: BookOpen, label: t('debter') },
    { to: '/analytics', icon: BarChart2, label: t('analytics') },
    ...(!isStaff ? [{ to: '/settings', icon: Settings, label: t('settings') }] : []),
  ];

  return (
    <div className="min-h-screen bg-background flex justify-center">
      <div className="w-full max-w-[430px] relative min-h-screen flex flex-col bg-background shadow-2xl">
        {settings.businesses.length > 1 && (
          <div className="sticky top-0 z-30 border-b border-border bg-card/95 px-4 py-2 backdrop-blur">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{t('currentBusiness')}</p>
                <p className="truncate text-sm font-semibold text-foreground">{currentBusiness.name}</p>
              </div>
              <select
                value={settings.currentBusinessId}
                onChange={(event) => switchBusiness(event.target.value)}
                className="max-w-[180px] rounded-xl border border-border bg-muted px-3 py-2 text-xs text-foreground outline-none"
              >
                {settings.businesses.map((business) => (
                  <option key={business.id} value={business.id}>{business.name}</option>
                ))}
              </select>
            </div>
          </div>
        )}
        <div className="flex-1 overflow-y-auto pb-24">
          <Outlet />
        </div>

        <button
          onClick={() => navigate('/transactions/add')}
          className="absolute bottom-20 left-1/2 -translate-x-1/2 w-14 h-14 rounded-full bg-accent shadow-lg flex items-center justify-center z-50 active:scale-95 transition-transform"
          style={{ boxShadow: '0 4px 20px rgba(22,163,74,0.5)' }}
        >
          <Plus className="text-accent-foreground" size={26} strokeWidth={2.5} />
        </button>

        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-card border-t border-border z-40"
          style={{ boxShadow: '0 -4px 24px rgba(0,0,0,0.08)' }}>
          <div className="flex items-stretch justify-between h-16 px-2">
            {navItems.map((item) => <NavItem key={item.to} {...item} />)}
          </div>
        </nav>
      </div>
    </div>
  );
}

function NavItem({ to, icon: Icon, label }: { to: string; icon: React.ElementType; label: string }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `w-full flex flex-col items-center justify-center gap-1 min-w-0 px-1 transition-colors ${
          isActive ? 'text-accent' : 'text-muted-foreground'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <div className={`p-1.5 rounded-xl transition-all ${isActive ? 'bg-brand-green-light' : ''}`}>
            <Icon size={18} strokeWidth={isActive ? 2.35 : 2} />
          </div>
          <span className="text-[10px] font-medium leading-tight text-center break-words line-clamp-2 max-w-[56px]">{label}</span>
        </>
      )}
    </NavLink>
  );
}

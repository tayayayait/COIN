import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { LayoutDashboard, TrendingUp, Briefcase, Trophy, Medal, Settings } from 'lucide-react';
import { clsx } from './UI';

interface NavItemProps {
  to: string;
  icon: React.ReactNode;
  label: string;
  isMobile?: boolean;
}

const NavItem: React.FC<NavItemProps> = ({ to, icon, label, isMobile }) => (
  <NavLink
    to={to}
    className={({ isActive }) =>
      clsx(
        'flex items-center transition-colors rounded-lg',
        isMobile ? 'flex-col justify-center py-1 px-1 h-full w-full text-[10px] gap-1' : 'px-4 py-3 gap-3 text-sm font-medium mb-1',
        isActive ? 'text-primary bg-primary/10' : 'text-textSecondary hover:text-textPrimary hover:bg-surface2',
      )
    }
  >
    {React.cloneElement(icon as React.ReactElement, { size: isMobile ? 20 : 20 })}
    <span>{label}</span>
  </NavLink>
);

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();

  const getPageTitle = (path: string) => {
    const p = path.split('/')[1];
    switch (p) {
      case 'markets':
        return '시장';
      case 'trade':
        return '트레이딩';
      case 'portfolio':
        return '포트폴리오';
      case 'rewards':
        return '리워드';
      case 'ranking':
        return '랭킹';
      case 'settings':
        return '설정';
      default:
        return 'MockInvest';
    }
  };

  const displayTitle = getPageTitle(location.pathname);

  return (
    <div className="flex min-h-screen bg-background text-textPrimary font-sans">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 border-r border-outline bg-surface1 sticky top-0 h-screen">
        <div className="p-6 border-b border-outline">
          <h1 className="text-xl font-bold font-display text-transparent bg-clip-text bg-gradient-to-r from-primary to-info tracking-tight">
            MockInvest
          </h1>
          <p className="text-xs text-textSecondary mt-2">모의투자 시뮬레이션</p>
        </div>
        <nav className="flex-1 p-4">
          <NavItem to="/markets" icon={<LayoutDashboard />} label="시장" />
          <NavItem to="/trade" icon={<TrendingUp />} label="트레이딩" />
          <NavItem to="/portfolio" icon={<Briefcase />} label="포트폴리오" />
          <NavItem to="/rewards" icon={<Trophy />} label="리워드" />
          <NavItem to="/ranking" icon={<Medal />} label="랭킹" />
        </nav>
        <div className="p-4 border-t border-outline">
          <NavItem to="/settings" icon={<Settings />} label="설정" />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 mb-14 lg:mb-0">
        {/* Mobile Topbar */}
        <header className="h-14 lg:hidden flex items-center justify-between px-4 border-b border-outline bg-surface1 sticky top-0 z-30">
          <span className="font-bold text-lg">{displayTitle}</span>
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-success animate-pulse"></div>
          </div>
        </header>

        {/* Desktop Topbar */}
        <header className="hidden lg:flex h-14 items-center justify-between px-6 border-b border-outline bg-surface1/70 backdrop-blur sticky top-0 z-30">
          <span className="text-sm text-textSecondary flex items-center gap-2">
            시스템 상태 <span className="w-1.5 h-1.5 rounded-full bg-success"></span>{' '}
            <span className="text-success font-medium">정상</span>
          </span>
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium">데모 계정</span>
            <div className="w-8 h-8 rounded-full bg-surface2 flex items-center justify-center border border-outline text-textSecondary">
              <span className="text-xs font-bold">U</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-y-auto overflow-x-hidden">{children}</main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 h-14 bg-surface1 border-t border-outline flex items-center justify-around z-40 lg:hidden px-2 pb-safe">
        <NavItem to="/markets" icon={<LayoutDashboard />} label="시장" isMobile />
        <NavItem to="/trade" icon={<TrendingUp />} label="트레이딩" isMobile />
        <NavItem to="/portfolio" icon={<Briefcase />} label="자산" isMobile />
        <NavItem to="/rewards" icon={<Trophy />} label="리워드" isMobile />
        <NavItem to="/ranking" icon={<Medal />} label="랭킹" isMobile />
      </nav>
    </div>
  );
};

import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Home, LineChart, Plane, Settings } from 'lucide-react';
import { cn } from '../../lib/utils';
import { loadLastLedgerView } from '../../lib/lastLedger';

// 家庭／個人合併成一格「帳本」（頁內切換），空出的位置給「報表」。
export function BottomNav() {
  const { pathname } = useLocation();
  const inLedger = pathname === '/family' || pathname === '/personal';
  const ledgerPath = inLedger ? pathname : loadLastLedgerView() === 'personal' ? '/personal' : '/family';

  const items = [
    { to: '/', label: '首頁', icon: Home, active: pathname === '/' },
    { to: ledgerPath, label: '帳本', icon: BookOpen, active: inLedger },
    { to: '/reports', label: '報表', icon: LineChart, active: pathname.startsWith('/reports') },
    { to: '/trips', label: '旅遊', icon: Plane, active: pathname.startsWith('/trips') },
    { to: '/settings', label: '設定', icon: Settings, active: pathname.startsWith('/settings') }
  ];

  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 rounded-t-2xl border-t border-slate-200 bg-card px-2 pt-2 shadow-[0_-6px_20px_-12px_rgb(var(--shadow)/0.25)] lg:hidden">
      <div className="grid grid-cols-5 gap-1">
        {items.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            aria-current={item.active ? 'page' : undefined}
            className={cn(
              'grid justify-items-center gap-1 rounded-lg px-1 py-2 text-xs font-semibold',
              item.active ? 'text-action' : 'text-slate-500'
            )}
          >
            <item.icon className="h-5 w-5" />
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

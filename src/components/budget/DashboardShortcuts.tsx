import { MapPin, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatAmount } from '../../lib/currency';
import { useAccounts } from '../../hooks/useAccounts';

/** 首頁兩個入口：資產（顯示淨資產）與消費地圖。報表已在底部導覽，這裡不再重複。 */
export function DashboardShortcuts() {
  const { accounts, netWorth, status } = useAccounts();
  const hasAccounts = status === 'ready' && accounts.length > 0;

  return (
    <section className="grid grid-cols-2 gap-3">
      <Link to="/assets" className="grid min-w-0 gap-2 rounded-xl border border-slate-200 bg-card p-4 shadow-sm hover:bg-slate-50">
        <span className="flex items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-700" aria-hidden="true">
            <Wallet className="h-4 w-4" />
          </span>
          <span className="text-sm font-semibold text-slate-600">資產</span>
        </span>
        <span className="block truncate text-lg font-bold text-slate-900">
          {hasAccounts ? formatAmount(netWorth.TWD, 'TWD') : '建立帳戶 →'}
        </span>
      </Link>
      <Link to="/map" className="grid min-w-0 gap-2 rounded-xl border border-slate-200 bg-card p-4 shadow-sm hover:bg-slate-50">
        <span className="flex items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-700" aria-hidden="true">
            <MapPin className="h-4 w-4" />
          </span>
          <span className="text-sm font-semibold text-slate-600">消費地圖</span>
        </span>
        <span className="block truncate text-lg font-bold text-slate-900">
          看足跡 →
        </span>
      </Link>
    </section>
  );
}

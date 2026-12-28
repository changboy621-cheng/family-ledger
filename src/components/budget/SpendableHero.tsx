import { memo } from 'react';
import { Link } from 'react-router-dom';
import { formatAmount } from '../../lib/currency';
import { formatRatio } from '../../lib/summaryView';
import { BUDGET_WARNING_RATIO, type Spendable } from '../../lib/budget';

interface SpendableHeroProps {
  spendable: Spendable | null;
  /** 本月已經過的比例（0–1），畫在進度條上當參考線。 */
  monthElapsed: number;
}

// 首頁主角：「這個月還能花多少」＋「每天可花」，比單看支出總額更知道好壞。
function SpendableHeroBase({ spendable, monthElapsed }: SpendableHeroProps) {
  if (!spendable) {
    return (
      <section className="rounded-xl border border-dashed border-slate-300 bg-card p-5 text-sm text-slate-600" aria-label="這個月還能花">
        設定家庭或個人的每月總預算，這裡就會顯示「這個月還能花多少、每天可花多少」。{' '}
        <Link to="/settings#budget" className="font-semibold text-action">
          去設定預算 →
        </Link>
      </section>
    );
  }

  const over = spendable.remaining < 0;
  const barTone = spendable.ratio > 1 ? 'bg-red-500' : spendable.ratio >= BUDGET_WARNING_RATIO ? 'bg-amber-500' : 'bg-emerald-500';

  return (
    <section className="rounded-2xl bg-card p-5 shadow" aria-label="這個月還能花">
      <p className="text-sm font-semibold text-slate-600">{over ? '這個月已經超支' : '這個月還能花'}</p>
      <p className={`mt-1 text-4xl font-extrabold tracking-tight ${over ? 'text-red-600' : 'text-slate-900'}`}>
        {formatAmount(Math.abs(spendable.remaining), 'TWD')}
      </p>
      <p className="mt-2 text-sm text-slate-700">
        {over ? (
          '先停一停非必要的花費，看看哪個類別可以收一收。'
        ) : (
          <>
            剩 {spendable.daysLeft} 天，
            <strong className="text-emerald-600">每天可花 {formatAmount(spendable.perDay, 'TWD')}</strong>
          </>
        )}
      </p>
      <div className="relative mt-4 h-2.5 rounded-full bg-slate-100">
        <div className={`h-2.5 rounded-full ${barTone}`} style={{ width: `${Math.min(spendable.ratio, 1) * 100}%` }} />
        <div
          className="absolute -top-1 h-[18px] w-0.5 bg-slate-400"
          style={{ left: `${Math.min(monthElapsed, 1) * 100}%` }}
          aria-hidden="true"
        />
      </div>
      <div className="mt-1.5 flex justify-between gap-3 text-xs text-slate-500">
        <span>
          預算 {formatAmount(spendable.budget, 'TWD')} 已用 {formatRatio(spendable.ratio)}
        </span>
        <span>月份已過 {formatRatio(monthElapsed)}</span>
      </div>
    </section>
  );
}

export const SpendableHero = memo(SpendableHeroBase);

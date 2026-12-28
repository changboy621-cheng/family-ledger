import { useMemo, useState } from 'react';
import type { Account } from '../../types';
import { formatRatio } from '../../lib/summaryView';
import {
  computeAllocation,
  CORE_TARGET,
  CORE_TOLERANCE,
  SINGLE_STOCK_MAX,
  USD_SHARE_RANGE,
  type RangeStatus
} from '../../lib/invest';

const RATE_KEY = 'familyLedger.usdRate';

function loadRate(): string {
  try {
    return localStorage.getItem(RATE_KEY) ?? '';
  } catch {
    return '';
  }
}

const STATUS_TEXT: Record<RangeStatus, string> = {
  below: 'text-amber-700',
  ok: 'text-emerald-600',
  above: 'text-amber-700'
};

interface BarProps {
  label: string;
  value: number;
  zone: [number, number];
  status: RangeStatus;
  note: string;
}

function Bar({ label, value, zone, status, note }: BarProps) {
  return (
    <div>
      <div className="flex justify-between gap-3 text-sm">
        <span className="font-semibold text-slate-700">{label}</span>
        <span className={`font-bold ${STATUS_TEXT[status]}`}>{formatRatio(value)}</span>
      </div>
      <div className="relative mt-1.5 h-2.5 rounded-full bg-slate-100">
        <div
          className="absolute inset-y-0 rounded-full bg-green-200"
          style={{ left: `${zone[0] * 100}%`, width: `${(zone[1] - zone[0]) * 100}%` }}
          aria-hidden="true"
        />
        <div
          className={`absolute -top-1 h-[18px] w-1 rounded ${status === 'ok' ? 'bg-emerald-600' : 'bg-amber-600'}`}
          style={{ left: `calc(${Math.min(Math.max(value, 0), 1) * 100}% - 2px)` }}
          aria-hidden="true"
        />
      </div>
      <p className="mt-1 text-xs text-slate-500">{note}</p>
    </div>
  );
}

/** 資產配置對照紀律：只提醒偏離，不叫人買賣。 */
export function AllocationCard({ accounts, balances }: { accounts: Account[]; balances: Map<string, number> }) {
  const [rateText, setRateText] = useState(loadRate);
  const rate = Number(rateText);
  const hasUsd = accounts.some((account) => account.currency === 'USD');
  const rateReady = !hasUsd || (Number.isFinite(rate) && rate > 0);
  const allocation = useMemo(
    () => computeAllocation(accounts, balances, rateReady && hasUsd ? rate : 0),
    [accounts, balances, rate, rateReady, hasUsd]
  );

  function changeRate(value: string) {
    setRateText(value);
    try {
      localStorage.setItem(RATE_KEY, value);
    } catch {
      // 存不了就只在這次有效。
    }
  }

  const usdNote = (status: RangeStatus) =>
    status === 'ok'
      ? `目標 ${formatRatio(USD_SHARE_RANGE.min)}–${formatRatio(USD_SHARE_RANGE.max)}，在範圍內`
      : status === 'below'
        ? `低於 ${formatRatio(USD_SHARE_RANGE.min)}，可以在下次再平衡時補一點美元`
        : `高於 ${formatRatio(USD_SHARE_RANGE.max)}，下次再平衡時留意`;
  const coreNote = (status: RangeStatus) =>
    status === 'ok'
      ? `目標核心 ${formatRatio(CORE_TARGET)}／衛星 ${formatRatio(1 - CORE_TARGET)}，在範圍內`
      : status === 'below'
        ? '衛星個股偏多，新資金優先放核心 ETF'
        : '核心偏多，衛星還有空間；但不必為了比例去追個股';

  return (
    <section className="grid gap-4 rounded-xl border border-slate-200 bg-card p-5 shadow-sm" aria-label="資產配置對照紀律">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-bold text-slate-900">資產配置對照紀律</h2>
        {hasUsd ? (
          <label className="flex items-center gap-2 text-xs text-slate-600">
            1 USD =
            <input
              className="h-9 w-20 rounded-lg border border-slate-300 bg-card px-2 text-right text-sm text-slate-900"
              inputMode="decimal"
              value={rateText}
              onChange={(event) => changeRate(event.target.value)}
              placeholder="匯率"
              aria-label="美元匯率（1 美元兌新台幣）"
            />
            TWD
          </label>
        ) : null}
      </div>

      {!rateReady ? (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">填上美元匯率，就能把美元帳戶折算進來。</p>
      ) : (
        <>
          {allocation.usdShare !== null && allocation.usdStatus ? (
            <Bar
              label="美元部位（佔淨資產）"
              value={allocation.usdShare}
              zone={[USD_SHARE_RANGE.min, USD_SHARE_RANGE.max]}
              status={allocation.usdStatus}
              note={usdNote(allocation.usdStatus)}
            />
          ) : null}
          {allocation.coreShare !== null && allocation.coreStatus ? (
            <Bar
              label="核心指數 ETF（佔投資）"
              value={allocation.coreShare}
              zone={[CORE_TARGET - CORE_TOLERANCE, CORE_TARGET + CORE_TOLERANCE]}
              status={allocation.coreStatus}
              note={coreNote(allocation.coreStatus)}
            />
          ) : (
            <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              把證券戶建成「投資・核心（指數 ETF）」或「投資・衛星（個股）」帳戶，就能對照核心 70%／衛星 30%。
            </p>
          )}
        </>
      )}

      <p className="text-xs text-slate-500">
        單一持股上限 {formatRatio(SINGLE_STOCK_MAX)}：App 沒有記錄個股明細，加碼前請自己確認。
      </p>
      <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">紀律三不：不借錢投資、不追熱門、不恐慌賣出。</p>
    </section>
  );
}

import { memo } from 'react';
import { Link } from 'react-router-dom';
import type { Transaction } from '../../types';
import { formatAmount } from '../../lib/currency';

interface RecentTransactionsProps {
  transactions: Transaction[];
  onEdit: (transaction: Transaction) => void;
}

function shortDate(date: string) {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
}

// 首頁「最近記帳」：記完一筆馬上看得到，也看得到另一半今天記了什麼；點一下編輯。
function RecentTransactionsBase({ transactions, onEdit }: RecentTransactionsProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-card p-5 shadow-sm" aria-label="最近記帳">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-bold text-slate-900">最近記帳</h2>
        <Link to="/family" className="text-sm font-semibold text-action">
          看帳本 →
        </Link>
      </div>
      {transactions.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">這個月還沒有交易，點右下角的「記一筆」開始吧！</p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-100">
          {transactions.map((transaction) => {
            const isFamily = transaction.ledger_type === 'family';
            const isExpense = transaction.type === 'expense';
            return (
              <li key={transaction.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 py-3 text-left"
                  onClick={() => onEdit(transaction)}
                  aria-label={`編輯 ${transaction.note || transaction.category?.name || '交易'}`}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-slate-50 text-xl" aria-hidden="true">
                    {transaction.category?.icon ?? '•'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-slate-900">
                      {transaction.note || transaction.category?.name || '未分類'}
                    </span>
                    <span className="block truncate text-xs text-slate-500">
                      <span className={`font-semibold ${isFamily ? 'text-family' : 'text-personal'}`}>
                        {isFamily ? '家庭' : '個人'}
                      </span>
                      {' · '}
                      {transaction.owner?.display_name ?? '我'} · {shortDate(transaction.transaction_date)}
                    </span>
                  </span>
                  <strong className={isExpense ? 'text-slate-900' : 'text-green-600'}>
                    {isExpense ? '−' : '+'}
                    {formatAmount(Number(transaction.amount), transaction.currency)}
                  </strong>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export const RecentTransactions = memo(RecentTransactionsBase);

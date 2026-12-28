import { useEffect, useState } from 'react';
import { getErrorMessage } from '../../lib/errors';
import { countDone, YEAR_REVIEW_ITEMS, type YearReviewItemId } from '../../lib/yearReview';
import { useYearReview } from '../../hooks/useYearReview';
import { useUIStore } from '../../store/uiStore';

/** 報表頁的年度總檢查清單：兩人共用，勾選即存，覆盤筆記離開輸入框時存。 */
export function YearReviewCard({ year }: { year: number }) {
  const { review, status, reload, save } = useYearReview(year);
  const showToast = useUIStore((state) => state.showToast);
  const [note, setNote] = useState(review.note);
  useEffect(() => setNote(review.note), [review.note]);

  const done = countDone(review.checks);

  async function persist(next: Parameters<typeof save>[0]) {
    try {
      await save(next);
    } catch (error) {
      showToast(getErrorMessage(error, '儲存失敗，請稍後再試。'), 'error');
    }
  }

  function toggle(id: YearReviewItemId) {
    void persist({ checks: { ...review.checks, [id]: !review.checks[id] }, note });
  }

  return (
    <section id="year-review" className="scroll-mt-4 rounded-xl border border-slate-200 bg-card p-5 shadow-sm" aria-label={`${year} 年度總檢查`}>
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h2 className="font-bold text-slate-900">{year} 年度總檢查</h2>
          <p className="mt-0.5 text-xs text-slate-500">每年 12 月做一次，兩人共用；明年可以翻回來對照。</p>
        </div>
        {status === 'ready' ? (
          <span className="text-sm font-bold text-action">
            {done} / {YEAR_REVIEW_ITEMS.length}
          </span>
        ) : null}
      </div>

      {status === 'unavailable' ? (
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          年度總檢查還沒啟用：請先在 Supabase 的 SQL Editor 執行 <code className="font-semibold">017_investment_accounts_year_review.sql</code>。
        </p>
      ) : status === 'error' ? (
        <p className="mt-3 text-sm text-slate-600">
          載入失敗。
          <button type="button" className="ml-2 font-semibold text-action" onClick={() => void reload()}>
            重試
          </button>
        </p>
      ) : status === 'loading' ? (
        <p className="mt-3 text-sm text-slate-500">載入中...</p>
      ) : (
        <>
          <ul className="mt-3 divide-y divide-slate-100">
            {YEAR_REVIEW_ITEMS.map((item) => (
              <li key={item.id}>
                <label className="flex cursor-pointer items-center gap-3 py-3">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-[rgb(var(--family))]"
                    checked={Boolean(review.checks[item.id])}
                    onChange={() => toggle(item.id)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className={`block font-semibold ${review.checks[item.id] ? 'text-slate-500 line-through' : 'text-slate-900'}`}>
                      {item.title}
                    </span>
                    <span className="block text-xs text-slate-500">{item.hint}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <label className="mt-2 grid gap-2 text-sm font-medium text-slate-700">
            覆盤筆記
            <textarea
              className="min-h-24 rounded-lg border border-slate-300 bg-card px-3 py-2 text-slate-900 outline-none focus:border-action focus:ring-2 focus:ring-action/30"
              value={note}
              maxLength={4000}
              onChange={(event) => setNote(event.target.value)}
              onBlur={() => {
                if (note !== review.note) void persist({ checks: review.checks, note });
              }}
              placeholder="今年的覆盤：做得好的、想調整的、明年最想守住的一件事"
            />
          </label>
        </>
      )}
    </section>
  );
}

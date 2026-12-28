import { describe, expect, it } from 'vitest';
import { countDone, isReviewMonth, parseYearReview } from './yearReview';

describe('yearReview', () => {
  it('解析資料庫列：只保留已知項目的 true，壞資料退回空白', () => {
    expect(parseYearReview({ year: 2026, checks: { rebalance: true, talk: false, hacked: true }, note: '筆記' }, 2026)).toEqual({
      year: 2026,
      checks: { rebalance: true },
      note: '筆記'
    });
    expect(parseYearReview(null, 2026)).toEqual({ year: 2026, checks: {}, note: '' });
    expect(parseYearReview({ year: 2026, checks: 'x', note: 3 }, 2026)).toEqual({ year: 2026, checks: {}, note: '' });
  });

  it('計算完成數與 12 月判斷', () => {
    expect(countDone({ rebalance: true, letter: true, talk: false })).toBe(2);
    expect(isReviewMonth('2026-12')).toBe(true);
    expect(isReviewMonth('2026-11')).toBe(false);
  });
});

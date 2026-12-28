import { z } from 'zod';

/** 年度總檢查（每年 12 月）：與 30 年計劃對應的五件事。 */
export const YEAR_REVIEW_ITEMS = [
  { id: 'rebalance', title: '資產再平衡', hint: '對照資產頁的配置紀律，偏離才調整' },
  { id: 'insurance', title: '保單健檢', hint: '保額、受益人、孩子的保障' },
  { id: 'talk', title: '夫妻深談', hint: '明年的家庭預算、兩人旅行與目標' },
  { id: 'letter', title: '寫信給孩子', hint: '每年一封，寫下這一年看到的她' },
  { id: 'reflect', title: '人生覆盤三問', hint: '把答案寫在下方筆記，明年對照' }
] as const;

export type YearReviewItemId = (typeof YEAR_REVIEW_ITEMS)[number]['id'];
export type YearReviewChecks = Partial<Record<YearReviewItemId, boolean>>;

export interface YearReview {
  year: number;
  checks: YearReviewChecks;
  note: string;
}

const yearReviewRowSchema = z.object({
  year: z.coerce.number(),
  checks: z.record(z.boolean()).catch({}),
  note: z.string().catch('')
});

export function parseYearReview(row: unknown, year: number): YearReview {
  const parsed = yearReviewRowSchema.safeParse(row);
  if (!parsed.success) return { year, checks: {}, note: '' };
  const checks: YearReviewChecks = {};
  for (const item of YEAR_REVIEW_ITEMS) if (parsed.data.checks[item.id]) checks[item.id] = true;
  return { year: parsed.data.year, checks, note: parsed.data.note };
}

export function countDone(checks: YearReviewChecks): number {
  return YEAR_REVIEW_ITEMS.filter((item) => checks[item.id]).length;
}

/** 12 月才在首頁提醒。 */
export function isReviewMonth(yearMonth: string): boolean {
  return yearMonth.endsWith('-12');
}

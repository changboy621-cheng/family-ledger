import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { parseYearReview, type YearReview, type YearReviewChecks } from '../lib/yearReview';
import { useAuthStore } from '../store/authStore';

type Status = 'loading' | 'ready' | 'error' | 'unavailable';

function isMissingSchema(error: { code?: string; message?: string }) {
  return ['42P01', 'PGRST202', 'PGRST205'].includes(error.code ?? '') || /does not exist|could not find/i.test(error.message ?? '');
}

/** 某一年的年度總檢查（家庭共用一份）；資料庫還沒跑 017 migration 時 status 為 'unavailable'。 */
export function useYearReview(year: number) {
  const profile = useAuthStore((state) => state.profile);
  const [review, setReview] = useState<YearReview>({ year, checks: {}, note: '' });
  const [status, setStatus] = useState<Status>('loading');
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    if (!profile) return;
    const request = ++requestRef.current;
    setStatus('loading');
    const { data, error } = await supabase
      .from('year_reviews')
      .select('year, checks, note')
      .eq('family_id', profile.family_id)
      .eq('year', year)
      .maybeSingle();
    if (request !== requestRef.current) return;
    if (error) {
      console.error('年度總檢查載入失敗', error);
      setStatus(isMissingSchema(error) ? 'unavailable' : 'error');
      return;
    }
    setReview(parseYearReview(data, year));
    setStatus('ready');
  }, [profile, year]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = useCallback(
    async (next: { checks: YearReviewChecks; note: string }) => {
      if (!profile) return;
      const previous = review;
      setReview({ year, ...next });
      const { error } = await supabase.from('year_reviews').upsert({
        family_id: profile.family_id,
        year,
        checks: next.checks,
        note: next.note,
        updated_by: profile.id,
        updated_at: new Date().toISOString()
      });
      if (error) {
        setReview(previous);
        throw error;
      }
    },
    [profile, review, year]
  );

  return { review, status, reload: load, save };
}

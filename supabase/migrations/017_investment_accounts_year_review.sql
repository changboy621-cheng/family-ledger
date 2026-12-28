-- 1. 帳戶種類加上兩種投資帳戶：核心（指數 ETF）、衛星（個股）。
--    轉帳進投資帳戶 = 「本月已投入」；資產頁依兩者餘額對照「核心 70%／衛星 30%」紀律。
-- 2. 年度總檢查：每個家庭每年一列，記錄 12 月清單的勾選與覆盤筆記，兩人共用。

alter table public.accounts drop constraint if exists accounts_kind_check;
alter table public.accounts
  add constraint accounts_kind_check
  check (kind in ('cash', 'bank', 'credit', 'other', 'investment_core', 'investment_satellite'));

create table if not exists public.year_reviews (
  family_id uuid not null references public.families(id) on delete cascade,
  year integer not null check (year between 2000 and 2200),
  -- 勾選狀態：{"rebalance": true, "insurance": false, ...}
  checks jsonb not null default '{}'::jsonb,
  note text not null default '' check (char_length(note) <= 4000),
  updated_by uuid references public.user_profiles(id) on delete set null,
  updated_at timestamptz default now(),
  primary key (family_id, year)
);

grant select, insert, update on public.year_reviews to authenticated;
alter table public.year_reviews enable row level security;

drop policy if exists "年度總檢查可見" on public.year_reviews;
create policy "年度總檢查可見" on public.year_reviews
  for select using (family_id = public.get_my_family_id());

drop policy if exists "年度總檢查可新增" on public.year_reviews;
create policy "年度總檢查可新增" on public.year_reviews
  for insert with check (family_id = public.get_my_family_id() and updated_by = auth.uid());

drop policy if exists "年度總檢查可更新" on public.year_reviews;
create policy "年度總檢查可更新" on public.year_reviews
  for update using (family_id = public.get_my_family_id())
  with check (family_id = public.get_my_family_id() and updated_by = auth.uid());

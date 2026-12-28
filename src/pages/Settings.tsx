import { useEffect, type ReactNode } from 'react';
import type { Currency } from '../types';
import { CURRENCIES } from '../lib/currency';
import { getErrorMessage } from '../lib/errors';
import { useUIStore } from '../store/uiStore';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { FamilyInvite } from '../components/family/FamilyInvite';
import { DataTools } from '../components/settings/DataTools';
import { EInvoiceImport } from '../components/settings/EInvoiceImport';
import { CategoryOrderManager } from '../components/settings/CategoryOrderManager';
import { BudgetManager } from '../components/settings/BudgetManager';
import { RecurringManager } from '../components/settings/RecurringManager';
import { SiriShortcut } from '../components/settings/SiriShortcut';
import { InlineEditField } from '../components/common/InlineEditField';
import { isValidDisplayName, MAX_DISPLAY_NAME_LENGTH } from '../lib/profile';

export function Settings() {
  const { profile, family, updateDisplayName, updateDefaultCurrency, updateFamilyName, signOut } = useAuth();
  const showToast = useUIStore((state) => state.showToast);
  const { hash } = useLocation();

  // 從首頁預算卡「設定／調整」連過來（/settings#budget）時捲到預算區塊。
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [hash]);

  async function changeDefaultCurrency(currency: Currency) {
    if (currency === profile?.default_currency) return;
    try {
      await updateDefaultCurrency(currency);
      showToast('預設幣別已更新');
    } catch (error) {
      showToast(getErrorMessage(error, '更新失敗，請稍後再試。'), 'error');
    }
  }

  return (
    <div className="grid gap-8">
      <header className="pt-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">設定</h1>
      </header>

      <SettingsGroup title="我與家人">
        <section className="rounded-xl border border-slate-200 bg-card shadow-sm p-5">
          <h2 className="font-bold text-slate-900">個人設定</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <InlineEditField
              label="顯示名稱"
              value={profile?.display_name ?? ''}
              onSave={updateDisplayName}
              maxLength={MAX_DISPLAY_NAME_LENGTH}
              isValid={isValidDisplayName}
              invalidMessage="名稱不能空白。"
            />
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">記帳預設幣別</dt>
              <dd className="flex gap-1 rounded-lg bg-slate-100 p-1" role="group" aria-label="記帳預設幣別">
                {CURRENCIES.map((currency) => (
                  <button
                    key={currency}
                    type="button"
                    aria-pressed={profile?.default_currency === currency}
                    className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
                      profile?.default_currency === currency ? 'bg-slate-900 text-white' : 'text-slate-600'
                    }`}
                    onClick={() => void changeDefaultCurrency(currency)}
                  >
                    {currency}
                  </button>
                ))}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-slate-200 bg-card shadow-sm p-5">
          <h2 className="font-bold text-slate-900">家庭設定</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <InlineEditField
              label="家庭名稱"
              value={family?.name ?? ''}
              onSave={updateFamilyName}
              maxLength={MAX_DISPLAY_NAME_LENGTH}
              isValid={isValidDisplayName}
              invalidMessage="家庭名稱不能空白。"
            />
          </dl>
        </section>

        <FamilyInvite variant="plain" />
      </SettingsGroup>

      <SettingsGroup title="預算、固定收支與類別">
        <BudgetManager />
        <RecurringManager />
        <section className="rounded-xl border border-slate-200 bg-card shadow-sm p-5">
          <h2 className="font-bold text-slate-900">類別排序</h2>
          <CategoryOrderManager />
        </section>
      </SettingsGroup>

      <SettingsGroup title="匯入、匯出與捷徑">
        <EInvoiceImport />
        <DataTools />
        <SiriShortcut />
      </SettingsGroup>

      <button className="h-11 rounded-lg border border-red-200 bg-card font-semibold text-red-600" type="button" onClick={() => void signOut()}>
        登出
      </button>

      <p className="pt-2 text-center text-xs text-slate-400">版本 {__BUILD_TIME__}</p>
    </div>
  );
}

function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-4" aria-label={title}>
      <h2 className="px-1 text-sm font-bold tracking-wide text-slate-500">{title}</h2>
      {children}
    </section>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Lock, MapPin, Search, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Currency, LedgerType, Transaction } from '../types';
import { currentYearMonth } from '../lib/utils';
import { CURRENCIES, formatAmount } from '../lib/currency';
import { createdToastMessage, useLedgerTransactions } from '../hooks/useTransactions';
import { usePendingDelete } from '../hooks/usePendingDelete';
import { useLedgerAnalysis } from '../hooks/useLedgerAnalysis';
import { FAB } from '../components/common/FAB';
import { MonthPicker } from '../components/common/MonthPicker';
import { TransactionForm } from '../components/transaction/TransactionForm';
import { TransactionList } from '../components/transaction/TransactionList';
import { LedgerAnalysis } from '../components/transaction/LedgerAnalysis';
import { TransactionSearchModal, type CategoryDetailTarget } from '../components/transaction/TransactionSearchModal';
import { CollapsibleSection } from '../components/common/CollapsibleSection';
import { useUIStore } from '../store/uiStore';
import { getErrorMessage } from '../lib/errors';
import { saveLastLedgerView } from '../lib/lastLedger';

interface LedgerPageProps {
  ledgerType: LedgerType;
}

export function LedgerPage({ ledgerType }: LedgerPageProps) {
  const [yearMonth, setYearMonth] = useState(currentYearMonth());
  const [currencyFilter, setCurrencyFilter] = useState<Currency | 'all'>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [copySource, setCopySource] = useState<Transaction | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [categoryTarget, setCategoryTarget] = useState<CategoryDetailTarget | null>(null);
  const {
    transactions: analysisTransactions,
    groupedTransactions,
    loading,
    error,
    loadTransactions,
    createTransaction,
    deleteTransaction,
    updateTransaction
  } = useLedgerTransactions(ledgerType, yearMonth, currencyFilter);
  const analysis = useLedgerAnalysis(analysisTransactions, yearMonth);
  const isFamily = ledgerType === 'family';
  const showToast = useUIStore((state) => state.showToast);
  // 底部導覽的「帳本」會回到上次看的那本。
  useEffect(() => saveLastLedgerView(ledgerType), [ledgerType]);
  // 只顯示有金額的幣別；都沒有時至少顯示 TWD，避免空卡
  const activeCurrencies = useMemo(() => {
    const active = CURRENCIES.filter(
      (currency) =>
        analysis.summary.expense[currency] !== 0 ||
        analysis.summary.income[currency] !== 0 ||
        analysis.summary.balance[currency] !== 0
    );
    return active.length > 0 ? active : [CURRENCIES[0]];
  }, [analysis.summary]);

  async function handleCreate(input: Parameters<typeof createTransaction>[0]) {
    showToast(createdToastMessage(await createTransaction(input)));
  }

  const { pendingIds, requestDelete } = usePendingDelete(deleteTransaction);

  const handleDuplicate = useCallback((transaction: Transaction) => {
    setEditingTransaction(null);
    setCopySource(transaction);
    setShowForm(true);
  }, []);

  const handleSelectEdit = useCallback((transaction: Transaction) => {
    setEditingTransaction(transaction);
    setShowForm(true);
  }, []);

  async function handleEdit(input: Parameters<typeof createTransaction>[0]) {
    if (!editingTransaction) return;
    try {
      await updateTransaction({ id: editingTransaction.id, ...input });
      showToast('交易已更新');
      setEditingTransaction(null);
      setShowForm(false);
    } catch (error) {
      showToast(getErrorMessage(error, '更新失敗，請稍後再試。'), 'error');
    }
  }

  return (
    <div className="grid gap-5">
      <header className="grid gap-3 pt-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">帳本</h1>
        {/* 家庭／個人合併成同一頁，用頁內切換；保留雙色＋圖示＋文字，顏色不是唯一的辨識方式。 */}
        <nav aria-label="選擇帳本" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
          {(['family', 'personal'] as LedgerType[]).map((option) => {
            const active = option === ledgerType;
            const Icon = option === 'family' ? Users : Lock;
            return (
              <Link
                key={option}
                to={option === 'family' ? '/family' : '/personal'}
                replace
                aria-current={active ? 'page' : undefined}
                className={`grid justify-items-center rounded-lg px-2 py-2 transition ${
                  active ? `${option === 'family' ? 'bg-family' : 'bg-personal'} text-white shadow-sm` : 'text-slate-600'
                }`}
              >
                <span className="flex items-center gap-1.5 text-sm font-bold">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {active ? '✓ ' : ''}
                  {option === 'family' ? '家庭帳本' : '個人帳本'}
                </span>
                <span className="text-xs opacity-90">{option === 'family' ? '兩人都看得到' : '只有你看得到'}</span>
              </Link>
            );
          })}
        </nav>
      </header>

      <div className="flex items-stretch gap-2">
        <div className="flex-1">
          <MonthPicker value={yearMonth} onChange={setYearMonth} />
        </div>
        <button
          type="button"
          className="grid w-14 place-items-center rounded-lg border border-slate-200 bg-card text-slate-600 transition hover:text-action"
          onClick={() => setSearchOpen(true)}
          aria-label="搜尋交易"
          title="搜尋備註（跨全部月份）"
        >
          <Search className="h-5 w-5" />
        </button>
        {/* 地圖從底部導覽移到這裡，讓手機導覽列維持 5 格。 */}
        <Link
          to="/map"
          className="grid w-14 place-items-center rounded-lg border border-slate-200 bg-card text-slate-600 transition hover:text-action"
          aria-label="消費地圖"
          title="消費地圖"
        >
          <MapPin className="h-5 w-5" />
        </Link>
      </div>

      {error ? (
        <section className="rounded-xl border border-red-200 bg-card p-4 text-sm text-slate-600">
          本月財務資料載入失敗，請至下方交易清單按「重試」。
        </section>
      ) : (
      <section>
        <div className={`grid gap-3 ${activeCurrencies.length > 1 ? 'md:grid-cols-2' : ''}`}>
          {activeCurrencies.map((currency) => (
            <div key={currency} className={`rounded-xl p-5 ${isFamily ? 'bg-familySoft' : 'bg-personalSoft'}`}>
              <p className="text-xs font-semibold text-slate-500">{currency}</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                結餘 {formatAmount(analysis.summary.balance[currency], currency)}
              </p>
              <div className="mt-1 flex gap-4 text-sm text-slate-500">
                <span>支出 {formatAmount(analysis.summary.expense[currency], currency)}</span>
                <span>收入 {formatAmount(analysis.summary.income[currency], currency)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      <div className="flex gap-2">
        {(['all', 'TWD', 'USD'] as const).map((option) => (
          <button
            key={option}
            className={`rounded-full px-3 py-2 text-sm font-semibold ${
              currencyFilter === option ? 'bg-slate-900 text-white' : 'bg-card text-slate-600'
            }`}
            type="button"
            onClick={() => setCurrencyFilter(option)}
          >
            {option === 'all' ? '全部' : option}
          </button>
        ))}
      </div>

      {/* 明細預設展開：打開帳本就看得到自己記的帳；圖表分析維持收合。 */}
      <CollapsibleSection title="本月明細" subtitle="本月每一筆交易，依日期排列" defaultOpen>
        <TransactionList
          groupedTransactions={groupedTransactions}
          loading={loading}
          error={error}
          onRetry={loadTransactions}
          onDelete={requestDelete}
          onEdit={handleSelectEdit}
          onDuplicate={handleDuplicate}
          hiddenIds={pendingIds}
        />
      </CollapsibleSection>

      {!error ? (
        <CollapsibleSection title="圖表分析" subtitle="前 3 大類別、支出分類、付款方式、趨勢">
          <LedgerAnalysis
            analysis={analysis}
            isFamily={isFamily}
            currencyFilter={currencyFilter}
            yearMonth={yearMonth}
            onSelectCategory={setCategoryTarget}
          />
        </CollapsibleSection>
      ) : null}

      <FAB ledgerType={ledgerType} onSelect={() => setShowForm(true)} />

      {showForm ? (
        <TransactionForm
          initialLedgerType={editingTransaction?.ledger_type ?? ledgerType}
          initialTransaction={editingTransaction}
          copyFrom={copySource}
          onSubmit={editingTransaction ? handleEdit : handleCreate}
          onDelete={deleteTransaction}
          onClose={() => {
            setShowForm(false);
            setEditingTransaction(null);
            setCopySource(null);
          }}
        />
      ) : null}

      {searchOpen || categoryTarget ? (
        <TransactionSearchModal
          ledgerType={ledgerType}
          category={categoryTarget}
          onClose={() => {
            setSearchOpen(false);
            setCategoryTarget(null);
          }}
          onUpdate={updateTransaction}
          onDelete={deleteTransaction}
        />
      ) : null}
    </div>
  );
}

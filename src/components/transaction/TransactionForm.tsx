import { useEffect, useRef, useState } from 'react';
import type { Currency, LedgerType, PaymentMethod, Transaction, TransactionType } from '../../types';
import { currencies, normalizeAmount } from '../../lib/currency';
import { getErrorMessage } from '../../lib/errors';
import { paymentMethodLabel } from '../../lib/constants';
import { todayISO } from '../../lib/utils';
import type { Coordinates } from '../../lib/geo';
import { useAuthStore } from '../../store/authStore';
import { useCategories } from '../../hooks/useCategories';
import { useFamilyMembers } from '../../hooks/useFamilyMembers';
import { useEntrySuggestions } from '../../hooks/useEntrySuggestions';
import { categoryNoteKey, pinnedNotesKey, selectNoteSuggestions, togglePin } from '../../lib/suggestions';
import { loadStringList, saveStringList } from '../../lib/search';
import { useUIStore } from '../../store/uiStore';
import type { TransactionInput } from '../../hooks/useTransactions';
import { AmountInput } from '../common/AmountInput';
import { CategoryPicker } from '../common/CategoryPicker';
import { LocationPicker } from '../common/LocationPicker';
import { Modal } from '../common/Modal';
import { MoveToTripModal } from '../trip/MoveToTripModal';
import { AccountIcon } from '../assets/AccountIcon';
import { ReceiptScanButton, ReceiptScanStatus } from './ReceiptScanner';
import { useReceiptScanner } from './useReceiptScanner';
import { supabase } from '../../lib/supabase';
import { newClientId } from '../../lib/offlineQueue';
import type { ReceiptScan } from '../../lib/receipt';
import { useAccounts } from '../../hooks/useAccounts';
import { isInvestmentKind, paymentMethodForKind } from '../../lib/accounts';
import { loadLastAccountId, saveLastAccountId } from '../../lib/lastLedger';

interface TransactionFormProps {
  initialLedgerType: LedgerType;
  onSubmit: (input: TransactionInput) => Promise<void>;
  onClose: () => void;
  initialTransaction?: Transaction | null;
  /** 有傳入時，編輯支出可「移到旅遊帳本」（搬過去後用它刪掉原本那筆）。 */
  onDelete?: (transactionId: string) => Promise<void>;
  /** 「再記一筆一樣的」：帶入這筆的帳本、收支、金額、類別、付款與備註，日期用今天，存成新的一筆。 */
  copyFrom?: Transaction | null;
}

export function TransactionForm({ initialLedgerType, onSubmit, onClose, initialTransaction, onDelete, copyFrom }: TransactionFormProps) {
  // 欄位初值：編輯用原本那筆；複製用來源那筆（但日期、發票、照片、地點不沿用）。
  const seed = initialTransaction ?? copyFrom ?? null;
  const profile = useAuthStore((state) => state.profile);
  const [ledgerType, setLedgerType] = useState<LedgerType>(seed?.ledger_type ?? initialLedgerType);
  const [type, setType] = useState<TransactionType>(seed?.type ?? 'expense');
  const [currency, setCurrency] = useState<Currency>(seed?.currency ?? profile?.default_currency ?? 'TWD');
  const [amount, setAmount] = useState(seed ? String(seed.amount) : '');
  const [categoryId, setCategoryId] = useState(seed?.category_id ?? '');
  const [transactionDate, setTransactionDate] = useState(initialTransaction?.transaction_date ?? todayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(seed?.payment_method ?? 'cash');
  const [note, setNote] = useState(seed?.note ?? '');
  const [ownerId, setOwnerId] = useState(initialTransaction?.owner_id ?? profile?.id ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [movingToTrip, setMovingToTrip] = useState(false);
  // 拍收據：辨識結果帶入表單，照片勾選保存時才上傳。
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [keepPhoto, setKeepPhoto] = useState(true);
  const [invoiceNumber, setInvoiceNumber] = useState<string | null>(initialTransaction?.invoice_number ?? null);
  const { categories, createCategory, updateCategory, deleteCategory } = useCategories(type);
  const { members } = useFamilyMembers();
  const { noteHistory, noteDefaults, notesByCategory, categoryNoteDefaults } = useEntrySuggestions(ledgerType, type);
  const showToast = useUIStore((state) => state.showToast);
  const [pinnedNotes, setPinnedNotes] = useState<string[]>([]);
  const [coords, setCoords] = useState<Coordinates | null>(
    initialTransaction?.latitude != null && initialTransaction?.longitude != null
      ? { latitude: initialTransaction.latitude, longitude: initialTransaction.longitude }
      : null
  );
  const [placeName, setPlaceName] = useState(initialTransaction?.place_name ?? '');
  // 資產管理：付款帳戶。新增時預設上次用的帳戶（同幣別才帶入）。
  const { activeAccounts, status: accountStatus } = useAccounts();
  // 投資帳戶不拿來付日常開銷，記一筆時不列出（轉帳進投資帳戶請到資產頁）。
  const accountChoices = activeAccounts.filter((account) => account.currency === currency && !isInvestmentKind(account.kind));
  const accountsEnabled = accountStatus === 'ready' && activeAccounts.length > 0;
  const [accountId, setAccountId] = useState<string | null>(seed ? seed.account_id ?? null : null);
  const [accountTouched, setAccountTouched] = useState(Boolean(seed));
  const lastAccountId = loadLastAccountId();
  const effectiveAccountId =
    accountTouched || !lastAccountId
      ? accountId
      : accountChoices.some((account) => account.id === lastAccountId)
        ? lastAccountId
        : null;
  const selectedAccount = accountChoices.find((account) => account.id === effectiveAccountId) ?? null;

  function chooseAccount(id: string | null) {
    setAccountTouched(true);
    setAccountId(id);
    const account = activeAccounts.find((item) => item.id === id);
    if (account) setPaymentMethod(paymentMethodForKind(account.kind));
  }

  // 釘選清單依帳本／收支型別分開存；切換時重讀。
  useEffect(() => {
    setPinnedNotes(loadStringList(localStorage, pinnedNotesKey(ledgerType, type)));
  }, [ledgerType, type]);

  // 備註圓籤跟著分類走：選哪個分類就列那個分類用過的備註；輸入文字時再補上其他分類的相符備註。
  const noteSuggestions = selectNoteSuggestions({
    categoryId,
    query: note,
    pinned: pinnedNotes,
    notesByCategory,
    allNotes: noteHistory,
    noteDefaults
  });

  /** 點圓籤：帶入備註＋該備註上次的分類與付款方式；金額只在尚未輸入時帶入（不覆蓋）。 */
  function applySuggestion(suggestion: string) {
    setNote(suggestion);
    // 這個分類用過的備註：帶入它在此分類的金額／付款方式，分類不動。
    // 其他分類的備註（輸入搜尋時出現）：沿用它最近一次的分類並切換過去。
    const scoped = categoryNoteDefaults.get(categoryNoteKey(categoryId, suggestion));
    const defaults = scoped ?? noteDefaults.get(suggestion);
    if (!defaults) return;
    if (!scoped && defaults.category_id && categories.some((category) => category.id === defaults.category_id)) {
      setCategoryId(defaults.category_id);
    }
    if (defaults.payment_method) setPaymentMethod(defaults.payment_method);
    if (!amount.trim() && defaults.amount != null) {
      if (defaults.currency) setCurrency(defaults.currency);
      setAmount(String(defaults.amount));
    }
  }

  function togglePinned(suggestion: string) {
    const next = togglePin(pinnedNotes, suggestion);
    setPinnedNotes(next);
    saveStringList(localStorage, pinnedNotesKey(ledgerType, type), next);
    showToast(next.includes(suggestion) ? '已釘選常用備註' : '已取消釘選');
  }

  // 觸控長按釘選：500ms 觸發；觸發後抑制「同一顆」圓籤下一次點擊的帶入。
  // firedFor 記錄觸發長按的備註字串（而非單一布林值），避免某顆圓籤的長按
  // 因 iOS 原生選字選單吃掉合成 click 而殘留 true，誤把「另一顆」圓籤的下一次點擊也吃掉。
  const longPressRef = useRef<{ timer: number; firedFor: string | null }>({ timer: 0, firedFor: null });
  function startLongPress(suggestion: string, pointerType: string) {
    window.clearTimeout(longPressRef.current.timer); // 多點觸控時先清掉前一顆圓籤未觸發的計時器，避免孤兒 timer 誤觸
    if (pointerType !== 'touch') return; // 桌面用右鍵（contextmenu）
    longPressRef.current.firedFor = null;
    longPressRef.current.timer = window.setTimeout(() => {
      longPressRef.current.firedFor = suggestion;
      togglePinned(suggestion);
    }, 500);
  }
  function cancelLongPress() {
    window.clearTimeout(longPressRef.current.timer);
  }
  function handleSuggestionClick(suggestion: string) {
    if (longPressRef.current.firedFor === suggestion) {
      longPressRef.current.firedFor = null;
      return;
    }
    longPressRef.current.firedFor = null;
    applySuggestion(suggestion);
  }

  // 元件卸載時清掉未觸發的長按計時器，避免對已關閉的表單觸發釘選。
  useEffect(() => () => window.clearTimeout(longPressRef.current.timer), []);

  useEffect(() => {
    setLedgerType(seed?.ledger_type ?? initialLedgerType);
    setType(seed?.type ?? 'expense');
    setCurrency(seed?.currency ?? profile?.default_currency ?? 'TWD');
    setAmount(seed ? String(seed.amount) : '');
    setCategoryId(seed?.category_id ?? '');
    setTransactionDate(initialTransaction?.transaction_date ?? todayISO());
    setPaymentMethod(seed?.payment_method ?? 'cash');
    setNote(seed?.note ?? '');
    setOwnerId(initialTransaction?.owner_id ?? profile?.id ?? '');
    setCoords(
      initialTransaction?.latitude != null && initialTransaction?.longitude != null
        ? { latitude: initialTransaction.latitude, longitude: initialTransaction.longitude }
        : null
    );
    setPlaceName(initialTransaction?.place_name ?? '');
    setError('');
  }, [initialLedgerType, initialTransaction, seed, profile?.default_currency, profile?.id]);

  useEffect(() => {
    if (categories.length > 0 && !categories.some((category) => category.id === categoryId)) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  function applyReceiptScan(scan: ReceiptScan, file: File) {
    setReceiptFile(file);
    // 電子發票一定是新台幣。
    if (scan.source === 'qr') setCurrency('TWD');
    if (scan.amount) setAmount(String(scan.amount));
    if (scan.date) setTransactionDate(scan.date);
    if (scan.invoiceNumber) setInvoiceNumber(scan.invoiceNumber);
  }

  const receiptScanner = useReceiptScanner(applyReceiptScan);

  function cycleCurrency() {
    const index = currencies.findIndex((item) => item.code === currency);
    setCurrency(currencies[(index + 1) % currencies.length].code);
  }

  function currencyLabel(code: Currency) {
    return currencies.find((item) => item.code === code)?.label ?? code;
  }

  /** 勾選保存照片時，壓縮後上傳到 receipts/{家庭}/{自己}/；失敗或離線就不存照片，帳照記。 */
  async function uploadReceiptIfNeeded(): Promise<string | null | undefined> {
    if (!receiptFile || !keepPhoto || !profile) return undefined;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      showToast('目前離線，這次不保存收據照片', 'error');
      return undefined;
    }
    try {
      const { compressReceipt } = await import('../../lib/receiptImage');
      const blob = await compressReceipt(receiptFile);
      const path = `${profile.family_id}/${profile.id}/${newClientId()}.jpg`;
      const { error: uploadError } = await supabase.storage.from('receipts').upload(path, blob, { contentType: 'image/jpeg' });
      if (uploadError) throw uploadError;
      return path;
    } catch (uploadError) {
      console.error('收據照片上傳失敗', uploadError);
      showToast('收據照片沒有存成功，帳已照常記下', 'error');
      return undefined;
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const normalizedAmount = normalizeAmount(amount, currency);

    if (!normalizedAmount) {
      setError('請輸入大於 0 的金額。');
      return;
    }

    if (!categoryId) {
      setError('請選擇類別。');
      return;
    }

    setSaving(true);
    try {
      const receiptPath = await uploadReceiptIfNeeded();
      await onSubmit({
        ledger_type: ledgerType,
        type,
        amount: normalizedAmount,
        currency,
        category_id: categoryId,
        transaction_date: transactionDate,
        payment_method: selectedAccount ? paymentMethodForKind(selectedAccount.kind) : paymentMethod,
        invoice_number: invoiceNumber,
        receipt_url: receiptPath,
        // 帳戶：沒有啟用資產功能、這筆原本也沒帳戶時不送此欄位（相容尚未跑 015 migration 的資料庫）。
        account_id: accountsEnabled || initialTransaction?.account_id ? (selectedAccount?.id ?? null) : undefined,
        note,
        latitude: coords?.latitude ?? null,
        longitude: coords?.longitude ?? null,
        place_name: coords ? placeName : null,
        owner_id: ledgerType === 'family' ? ownerId || profile?.id : undefined
      });
      if (selectedAccount) saveLastAccountId(selectedAccount.id);
      setAmount('');
      setNote('');
      onClose();
    } catch (submitError) {
      setError(
        typeof navigator !== 'undefined' && !navigator.onLine
          ? '目前離線，請連上網路後再試。'
          : getErrorMessage(submitError, '儲存失敗，請稍後再試。')
      );
    } finally {
      setSaving(false);
    }
  }

  // 「更多選項」收合時的摘要，讓使用者不用展開也看得到目前的日期／付款／歸屬／地點。
  const ownerName =
    ledgerType === 'family' && members.length > 1 ? members.find((member) => member.id === ownerId)?.display_name : undefined;
  const moreSummary = [
    transactionDate === todayISO() ? '今天' : transactionDate.slice(5).replace('-', '/'),
    selectedAccount?.name,
    ownerName,
    coords ? '📍' : undefined
  ]
    .filter(Boolean)
    .join(' · ');

  const noteField = (
    <label className="grid gap-2 text-sm font-medium text-slate-700">
      備註
      <textarea
        className="min-h-20 rounded-lg border border-slate-300 bg-card px-3 py-2 text-slate-900 outline-none focus:border-action focus:ring-2 focus:ring-action/30"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="晚餐、機票、生活用品..."
      />
      {noteSuggestions.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {noteSuggestions.map((suggestion) => {
            const pinned = pinnedNotes.includes(suggestion);
            return (
              <button
                key={suggestion}
                type="button"
                className={`max-w-[14rem] truncate select-none rounded-full border px-3 py-1 text-xs active:bg-slate-50 ${
                  pinned ? 'border-action bg-actionSoft text-action' : 'border-slate-200 bg-card text-slate-600'
                }`}
                style={{ WebkitTouchCallout: 'none' }}
                onClick={() => handleSuggestionClick(suggestion)}
                onContextMenu={(event) => {
                  event.preventDefault();
                  togglePinned(suggestion);
                }}
                onPointerDown={(event) => startLongPress(suggestion, event.pointerType)}
                onPointerUp={cancelLongPress}
                onPointerLeave={cancelLongPress}
                title="點一下帶入；長按（或右鍵）釘選"
              >
                {pinned ? '📌 ' : ''}
                {suggestion}
              </button>
            );
          })}
        </div>
      ) : null}
    </label>
  );

  const dialogTitle = initialTransaction ? '編輯交易' : '記一筆';

  if (movingToTrip && initialTransaction && onDelete) {
    return (
      <MoveToTripModal
        transaction={initialTransaction}
        onDeleteOriginal={onDelete}
        onMoved={onClose}
        onClose={() => setMovingToTrip(false)}
      />
    );
  }

  return (
    <Modal title={dialogTitle} onClose={onClose}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-slate-900">{dialogTitle}</h2>
        <button className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100" type="button" onClick={onClose}>
          關閉
        </button>
      </div>

      <form className="mt-5 grid gap-5" onSubmit={handleSubmit}>
          {/* 頂部一列：帳本（家庭綠／個人藍，附 ✓ 文字）＋支出／收入。 */}
          <div className="flex items-stretch gap-2">
            <div className="grid flex-1 grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              {(['family', 'personal'] as LedgerType[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={ledgerType === option}
                  className={`rounded-md px-2 py-2.5 text-sm font-bold transition ${
                    ledgerType === option
                      ? `${option === 'family' ? 'bg-family' : 'bg-personal'} text-white shadow-sm`
                      : 'text-slate-500'
                  }`}
                  onClick={() => setLedgerType(option)}
                >
                  {ledgerType === option ? '✓ ' : ''}
                  {option === 'family' ? '家庭帳本' : '個人帳本'}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              {(['expense', 'income'] as TransactionType[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={type === option}
                  className={`rounded-md px-3 text-sm font-semibold ${
                    type === option ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                  onClick={() => setType(option)}
                >
                  {option === 'expense' ? '支出' : '收入'}
                </button>
              ))}
            </div>
          </div>

          {receiptScanner.input}
          {/* 金額第一：幣別在金額框左側、拍收據在右側；選好類別再按數字。 */}
          <AmountInput
            currency={currency}
            value={amount}
            onChange={setAmount}
            leading={
              <button
                type="button"
                className="h-11 shrink-0 rounded-lg bg-slate-100 px-3 text-sm font-bold text-slate-700"
                aria-label={`幣別：${currencyLabel(currency)}，點一下切換`}
                onClick={cycleCurrency}
              >
                {currency}
              </button>
            }
            trailing={type === 'expense' ? <ReceiptScanButton scanner={receiptScanner} hasFile={Boolean(receiptFile)} /> : null}
            between={
              <>
                <ReceiptScanStatus
                  scanner={receiptScanner}
                  file={receiptFile}
                  keepPhoto={keepPhoto}
                  onKeepPhotoChange={setKeepPhoto}
                  onClear={() => {
                    setReceiptFile(null);
                    setInvoiceNumber(initialTransaction?.invoice_number ?? null);
                  }}
                />
                <CategoryPicker
                  categories={categories}
                  value={categoryId}
                  onChange={setCategoryId}
                  onCreate={createCategory}
                  onUpdate={updateCategory}
                  onDelete={deleteCategory}
                  quickChips={8}
                />
              </>
            }
          />

          {!selectedAccount ? (
            <div className="flex gap-2">
              {(['cash', 'card'] as PaymentMethod[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={paymentMethod === option}
                  className={`rounded-full px-4 py-2 text-sm font-semibold ${
                    paymentMethod === option ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                  onClick={() => setPaymentMethod(option)}
                >
                  {paymentMethodLabel(option)}
                </button>
              ))}
            </div>
          ) : null}

          {noteField}

          <details className="group rounded-lg border border-slate-200">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm">
              <span className="font-medium text-slate-700">更多選項</span>
              <span className="truncate text-slate-500">{moreSummary}</span>
            </summary>
            <div className="grid gap-5 border-t border-slate-200 p-4">
          {accountsEnabled ? (
            <div className="grid gap-2">
              <span className="text-sm font-medium text-slate-700">{type === 'expense' ? '從哪個帳戶付' : '存進哪個帳戶'}</span>
              <div className="flex flex-wrap gap-2">
                {accountChoices.map((account) => (
                  <button
                    key={account.id}
                    type="button"
                    className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm font-semibold ${
                      selectedAccount?.id === account.id ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-card text-slate-600'
                    }`}
                    onClick={() => chooseAccount(account.id)}
                  >
                    <AccountIcon kind={account.kind} shared={account.owner_id === null} size="sm" />
                    {account.name}
                  </button>
                ))}
                <button
                  type="button"
                  className={`rounded-full px-4 py-2 text-sm font-semibold ${
                    !selectedAccount ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                  onClick={() => chooseAccount(null)}
                >
                  不指定
                </button>
              </div>
              {accountChoices.length === 0 ? <p className="text-xs text-slate-500">沒有 {currency} 的帳戶。</p> : null}
            </div>
          ) : null}
          {ledgerType === 'family' && members.length > 1 ? (
            <div className="grid gap-2">
              <span className="text-sm font-medium text-slate-700">這筆是誰花的</span>
              <div className="flex flex-wrap gap-2">
                {members.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    className={`flex items-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold transition ${
                      ownerId === member.id
                        ? 'border-action bg-actionSoft text-action'
                        : 'border-slate-200 bg-card text-slate-600'
                    }`}
                    onClick={() => setOwnerId(member.id)}
                  >
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: member.avatar_color }} />
                    {member.display_name}
                    {member.id === profile?.id ? '（我）' : ''}
                  </button>
                ))}
              </div>
              {ownerId && ownerId !== profile?.id ? (
                <p className="text-xs text-slate-500">這筆會記在對方名下，並標註由你（{profile?.display_name}）代記。</p>
              ) : null}
            </div>
          ) : null}

          <label className="grid gap-2 text-sm font-medium text-slate-700">
            日期
            <input
              className="h-11 rounded-lg border border-slate-300 bg-card px-3 text-slate-900 outline-none focus:border-action focus:ring-2 focus:ring-action/30"
              type="date"
              value={transactionDate}
              onChange={(event) => setTransactionDate(event.target.value)}
            />
          </label>


          <LocationPicker
            coords={coords}
            placeName={placeName}
            onChange={(nextCoords, nextName) => {
              setCoords(nextCoords);
              setPlaceName(nextName);
            }}
            onPhotoDate={setTransactionDate}
            autoLocateOnMount={!initialTransaction}
          />
            </div>
          </details>

          {initialTransaction?.type === 'expense' && onDelete ? (
            <button
              className="h-12 rounded-lg border border-slate-300 px-4 font-semibold text-slate-700 hover:bg-slate-50"
              type="button"
              onClick={() => setMovingToTrip(true)}
            >
              ✈️ 記錯了？移到旅遊帳本
            </button>
          ) : null}

          {/* 儲存鈕黏在畫面底部：表單再長也不用捲到最下面才能存。 */}
          <div className="sticky -bottom-5 -mx-5 -mb-5 grid gap-3 rounded-b-xl border-t border-slate-200 bg-card px-5 py-3 shadow-[0_-10px_24px_-14px_rgb(var(--shadow)/0.35)]">
            {error ? <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</p> : null}
            <button
              className="h-12 rounded-lg bg-action px-4 font-semibold text-white disabled:opacity-60"
              type="submit"
              disabled={saving}
            >
              {saving ? '儲存中...' : initialTransaction ? '更新交易' : '儲存交易'}
            </button>
          </div>
      </form>
    </Modal>
  );
}

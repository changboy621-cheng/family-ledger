import { memo, useState } from 'react';
import type { Transaction } from '../../types';
import { formatAmount } from '../../lib/currency';
import { DEFAULT_AVATAR_COLOR, paymentMethodLabel } from '../../lib/constants';
import { splitHighlight } from '../../lib/search';
import { CurrencyBadge } from '../common/CurrencyBadge';
import { CopyPlus, MapPin, Pencil, ReceiptText, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';

/** 收據照片在私有 bucket：開啟時才換一個 5 分鐘有效的網址。先開空白分頁，避免手機擋彈出視窗。 */
async function openReceipt(path: string) {
  const popup = window.open('', '_blank');
  const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 300);
  if (error || !data?.signedUrl) {
    popup?.close();
    window.alert('收據照片打不開，請稍後再試。');
    return;
  }
  if (popup) popup.location.href = data.signedUrl;
  else window.location.href = data.signedUrl;
}

interface TransactionItemProps {
  transaction: Transaction;
  onDelete?: (transactionId: string) => void;
  /** 「再記一筆一樣的」：用這筆當範本開新增表單。 */
  onDuplicate?: (transaction: Transaction) => void;
  onEdit?: (transaction: Transaction) => void;
  /** 實際記帳人的名稱（與歸屬人不同時才會傳入），用於顯示「○○ 代記」 */
  recorderName?: string;
  /** 搜尋結果用：備註中此關鍵字以黃底 <mark> 高亮。 */
  highlightKeyword?: string;
}

function TransactionItemBase({ transaction, onDelete, onEdit, onDuplicate, recorderName, highlightKeyword }: TransactionItemProps) {
  const isExpense = transaction.type === 'expense';
  // 備註預設單行截斷（不撐開版面），點一下切換顯示全文。
  const [noteExpanded, setNoteExpanded] = useState(false);
  const recordedByOther =
    transaction.recorded_by != null && transaction.recorded_by !== transaction.owner_id && Boolean(recorderName);

  return (
    <li className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-2xl" aria-hidden="true">
              {transaction.category?.icon ?? '•'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-slate-900">{transaction.category?.name ?? '未分類'}</p>
              {transaction.note ? (
                <button
                  type="button"
                  className={`block w-full text-left text-sm text-slate-500 ${
                    noteExpanded ? 'whitespace-pre-wrap break-words' : 'truncate'
                  }`}
                  onClick={() => setNoteExpanded((value) => !value)}
                  aria-expanded={noteExpanded}
                  title={noteExpanded ? '點一下收合備註' : '點一下展開完整備註'}
                >
                  {highlightKeyword
                    ? splitHighlight(transaction.note, highlightKeyword).map((segment, index) =>
                        segment.hit ? (
                          <mark key={index} className="rounded bg-yellow-200 px-0.5">
                            {segment.text}
                          </mark>
                        ) : (
                          <span key={index}>{segment.text}</span>
                        )
                      )
                    : transaction.note}
                </button>
              ) : (
                <p className="text-sm text-slate-500">無備註</p>
              )}
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: transaction.owner?.avatar_color ?? DEFAULT_AVATAR_COLOR }}
            />
            <span>{transaction.owner?.display_name ?? '我'}</span>
            {transaction.payment_method ? (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                {paymentMethodLabel(transaction.payment_method)}
              </span>
            ) : null}
            {transaction.latitude != null && transaction.longitude != null ? (
              <span
                className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600"
                title="已記錄消費地點"
              >
                <MapPin className="h-3 w-3" aria-hidden="true" />
                {transaction.place_name || '已定位'}
              </span>
            ) : null}
            {/* 固定收支由開 App 的人自動記入，「代記」沒有意義，改標示為固定。 */}
            {transaction.recurring_id ? (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600">🔁 固定</span>
            ) : recordedByOther ? (
              <span className="rounded-full bg-familySoft px-2 py-0.5 font-medium text-family">
                {recorderName} 代記
              </span>
            ) : null}
          </div>
        </div>
        <div className="grid justify-items-end gap-3">
          <div className="flex items-center gap-2">
            {transaction.currency !== 'TWD' ? <CurrencyBadge currency={transaction.currency} /> : null}
            <strong className={isExpense ? 'text-red-500' : 'text-green-600'}>
              {isExpense ? '-' : '+'}
              {formatAmount(Number(transaction.amount), transaction.currency)}
            </strong>
          </div>
          {onEdit || onDelete || onDuplicate || transaction.receipt_url ? (
            <div className="flex items-center gap-2">
              {transaction.receipt_url ? (
                <button
                  className="grid h-10 w-10 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-900"
                  type="button"
                  onClick={() => void openReceipt(transaction.receipt_url as string)}
                  aria-label="查看收據照片"
                  title="查看收據照片"
                >
                  <ReceiptText className="h-4 w-4" />
                </button>
              ) : null}
              {onDuplicate ? (
                <button
                  className="grid h-10 w-10 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-900"
                  type="button"
                  onClick={() => onDuplicate(transaction)}
                  aria-label="再記一筆一樣的"
                  title="再記一筆一樣的（日期用今天）"
                >
                  <CopyPlus className="h-4 w-4" />
                </button>
              ) : null}
              {onEdit ? (
                <button
                  className="grid h-10 w-10 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-900"
                  type="button"
                  onClick={() => onEdit(transaction)}
                  aria-label="編輯交易"
                  title="編輯交易"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              ) : null}
              {onDelete ? (
                <button
                  className="grid h-10 w-10 place-items-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                  type="button"
                  onClick={() => onDelete(transaction.id)}
                  aria-label="刪除交易"
                  title="刪除交易"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </li>
  );
}

export const TransactionItem = memo(TransactionItemBase);

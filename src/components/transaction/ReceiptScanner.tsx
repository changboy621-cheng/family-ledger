import { Camera, Loader2, X } from 'lucide-react';
import type { ReceiptScannerState } from './useReceiptScanner';

/** 金額框旁的相機小按鈕。 */
export function ReceiptScanButton({ scanner, hasFile }: { scanner: ReceiptScannerState; hasFile: boolean }) {
  return (
    <button
      type="button"
      disabled={scanner.busy}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-actionSoft text-action disabled:opacity-60"
      aria-label={hasFile ? '重拍收據' : '拍收據'}
      title={hasFile ? '重拍收據' : '拍收據（讀發票 QR Code 或辨識文字）'}
      onClick={scanner.open}
    >
      {scanner.busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
    </button>
  );
}

interface ReceiptScanStatusProps {
  scanner: ReceiptScannerState;
  file: File | null;
  keepPhoto: boolean;
  onKeepPhotoChange: (keep: boolean) => void;
  onClear: () => void;
}

/** 辨識進度、結果訊息與「保存照片」；沒有東西要說時不佔空間。 */
export function ReceiptScanStatus({ scanner, file, keepPhoto, onKeepPhotoChange, onClear }: ReceiptScanStatusProps) {
  const { stage, progress, message, busy } = scanner;
  if (!busy && !message && !file) return null;

  return (
    <div className="grid gap-1 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
      {stage === 'qr' ? <p>讀取發票 QR Code 中…</p> : null}
      {stage === 'ocr' ? (
        <p>沒有發票 QR Code，改用文字辨識 {Math.round(progress * 100)}%；第一次會下載中文字庫，請稍候。</p>
      ) : null}
      {message ? <p>{message}</p> : null}
      {file && !busy ? (
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            <input type="checkbox" checked={keepPhoto} onChange={(event) => onKeepPhotoChange(event.target.checked)} />
            保存收據照片
          </label>
          <button
            type="button"
            className="ml-auto grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100"
            aria-label="移除收據照片"
            onClick={() => {
              scanner.clearMessage();
              onClear();
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}
    </div>
  );
}

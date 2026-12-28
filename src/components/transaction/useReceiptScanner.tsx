import { useRef, useState } from 'react';
import type { ReceiptScan } from '../../lib/receipt';

type Stage = 'idle' | 'qr' | 'ocr';

export interface ReceiptScannerState {
  stage: Stage;
  progress: number;
  message: string;
  busy: boolean;
  /** 打開相機／相簿。 */
  open: () => void;
  clearMessage: () => void;
  /** 隱藏的檔案輸入框，放在表單任一處即可。 */
  input: JSX.Element;
}

/**
 * 「拍收據」：先掃電子發票 QR Code，掃不到再本機文字辨識，結果帶入金額／日期。
 * 全程在手機上處理，照片只有在勾選「保存照片」時才會上傳到自己的帳本空間。
 * 拆成 hook＋按鈕＋狀態列，讓記一筆把相機鈕放在金額旁、狀態訊息放在金額下方。
 */
export function useReceiptScanner(onScanned: (scan: ReceiptScan, file: File) => void): ReceiptScannerState {
  const inputRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<Stage>('idle');
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('');

  async function handleFile(next: File) {
    setMessage('');
    setStage('qr');
    try {
      const { scanReceipt } = await import('../../lib/receiptImage');
      const scan = await scanReceipt(next, (nextStage, ratio) => {
        setStage(nextStage);
        if (ratio !== undefined) setProgress(ratio);
      });
      onScanned(scan, next);
      const found = [scan.amount ? '金額' : '', scan.date ? '日期' : '', scan.invoiceNumber ? '發票號碼' : ''].filter(Boolean);
      setMessage(
        found.length > 0
          ? `${scan.source === 'qr' ? '已讀取發票 QR Code' : '已辨識收據文字'}，帶入${found.join('、')}，請核對。`
          : '看不出金額，照片已附上，請手動輸入。'
      );
    } catch (error) {
      console.error('收據辨識失敗', error);
      setMessage('辨識失敗，照片已附上，請手動輸入。');
      onScanned({ source: 'ocr' }, next);
    } finally {
      setStage('idle');
    }
  }

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept="image/*"
      capture="environment"
      className="hidden"
      data-testid="receipt-input"
      onChange={(event) => {
        const next = event.target.files?.[0];
        if (next) void handleFile(next);
        event.target.value = '';
      }}
    />
  );

  return {
    stage,
    progress,
    message,
    busy: stage !== 'idle',
    open: () => inputRef.current?.click(),
    clearMessage: () => setMessage(''),
    input
  };
}

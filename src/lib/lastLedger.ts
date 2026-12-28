import type { LedgerType } from '../types';

const LAST_LEDGER_KEY = 'familyLedger.lastLedgerType';

export function loadLastLedgerType(): LedgerType {
  try {
    return localStorage.getItem(LAST_LEDGER_KEY) === 'personal' ? 'personal' : 'family';
  } catch {
    return 'family';
  }
}

export function saveLastLedgerType(ledgerType: LedgerType) {
  try {
    localStorage.setItem(LAST_LEDGER_KEY, ledgerType);
  } catch {
    // 無法寫入（私密瀏覽等）就沿用預設，不影響記帳。
  }
}

const LAST_ACCOUNT_KEY = 'familyLedger.lastAccountId';

export function loadLastAccountId(): string | null {
  try {
    return localStorage.getItem(LAST_ACCOUNT_KEY);
  } catch {
    return null;
  }
}

export function saveLastAccountId(accountId: string) {
  try {
    localStorage.setItem(LAST_ACCOUNT_KEY, accountId);
  } catch {
    // 無法寫入就不記，下次不預選。
  }
}

// 底部導覽「帳本」要回到上次「看」的那本；與「上次記帳用的帳本」分開記，互不影響。
const LAST_VIEW_KEY = 'familyLedger.lastLedgerView';

export function loadLastLedgerView(): LedgerType {
  try {
    return localStorage.getItem(LAST_VIEW_KEY) === 'personal' ? 'personal' : 'family';
  } catch {
    return 'family';
  }
}

export function saveLastLedgerView(ledgerType: LedgerType) {
  try {
    localStorage.setItem(LAST_VIEW_KEY, ledgerType);
  } catch {
    // 無法寫入就預設家庭帳本。
  }
}

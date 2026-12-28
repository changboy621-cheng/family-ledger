import type { Account, AccountTransfer, Currency } from '../types';
import { isInvestmentKind } from './accounts';

// 投資紀律（30 年計劃）：美元部位 10–20%、核心指數 ETF 70%／衛星個股 30%、單一持股 ≤ 5%。
export const USD_SHARE_RANGE = { min: 0.1, max: 0.2 } as const;
export const CORE_TARGET = 0.7;
/** 核心比例在目標 ±5 個百分點內算「在範圍內」。 */
export const CORE_TOLERANCE = 0.05;
export const SINGLE_STOCK_MAX = 0.05;

/** 本月轉進投資帳戶的金額（從非投資帳戶轉入才算；投資帳戶之間互轉不算新投入）。 */
export function monthlyInvested(
  accounts: Account[],
  transfers: AccountTransfer[],
  yearMonth: string
): Record<Currency, number> {
  const kindById = new Map(accounts.map((account) => [account.id, account]));
  const total: Record<Currency, number> = { TWD: 0, USD: 0 };
  for (const transfer of transfers) {
    if (!transfer.transfer_date.startsWith(yearMonth)) continue;
    const to = kindById.get(transfer.to_account_id);
    const from = kindById.get(transfer.from_account_id);
    if (!to || !isInvestmentKind(to.kind)) continue;
    if (from && isInvestmentKind(from.kind)) continue;
    total[to.currency] += Number(transfer.amount);
  }
  return total;
}

export type RangeStatus = 'below' | 'ok' | 'above';

export interface Allocation {
  /** 淨資產（折合新台幣）。 */
  netWorthTWD: number;
  /** 美元部位佔淨資產比例；淨資產 ≤ 0 時為 null。 */
  usdShare: number | null;
  usdStatus: RangeStatus | null;
  /** 投資帳戶餘額（折合新台幣）。 */
  coreTWD: number;
  satelliteTWD: number;
  /** 核心佔投資比例；沒有投資餘額時為 null。 */
  coreShare: number | null;
  coreStatus: RangeStatus | null;
}

function rangeStatus(value: number, min: number, max: number): RangeStatus {
  if (value < min) return 'below';
  if (value > max) return 'above';
  return 'ok';
}

/** 依帳戶餘額與使用者輸入的美元匯率，算出配置比例並對照紀律。 */
export function computeAllocation(accounts: Account[], balances: Map<string, number>, usdRate: number): Allocation {
  const toTWD = (amount: number, currency: Currency) => (currency === 'USD' ? amount * usdRate : amount);
  let twd = 0;
  let usdInTWD = 0;
  let coreTWD = 0;
  let satelliteTWD = 0;
  for (const account of accounts) {
    const balance = balances.get(account.id) ?? 0;
    if (account.currency === 'USD') usdInTWD += balance * usdRate;
    else twd += balance;
    if (account.kind === 'investment_core') coreTWD += toTWD(balance, account.currency);
    if (account.kind === 'investment_satellite') satelliteTWD += toTWD(balance, account.currency);
  }
  const netWorthTWD = twd + usdInTWD;
  const usdShare = netWorthTWD > 0 ? usdInTWD / netWorthTWD : null;
  const invested = coreTWD + satelliteTWD;
  const coreShare = invested > 0 ? coreTWD / invested : null;
  return {
    netWorthTWD,
    usdShare,
    usdStatus: usdShare === null ? null : rangeStatus(usdShare, USD_SHARE_RANGE.min, USD_SHARE_RANGE.max),
    coreTWD,
    satelliteTWD,
    coreShare,
    coreStatus: coreShare === null ? null : rangeStatus(coreShare, CORE_TARGET - CORE_TOLERANCE, CORE_TARGET + CORE_TOLERANCE)
  };
}

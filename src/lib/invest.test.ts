import { describe, expect, it } from 'vitest';
import type { Account, AccountTransfer } from '../types';
import { computeAllocation, monthlyInvested } from './invest';

function account(overrides: Partial<Account>): Account {
  return {
    id: 'a',
    family_id: 'f1',
    owner_id: null,
    name: '帳戶',
    kind: 'bank',
    currency: 'TWD',
    opening_balance: 0,
    sort_order: 0,
    archived: false,
    ...overrides
  };
}

function transfer(overrides: Partial<AccountTransfer>): AccountTransfer {
  return { id: 't', family_id: 'f1', from_account_id: 'bank', to_account_id: 'etf', amount: 10000, transfer_date: '2026-12-05', ...overrides };
}

const accounts = [
  account({ id: 'bank' }),
  account({ id: 'etf', kind: 'investment_core' }),
  account({ id: 'stock', kind: 'investment_satellite' }),
  account({ id: 'usd', currency: 'USD', kind: 'investment_core' })
];

describe('monthlyInvested', () => {
  it('只算本月、從非投資帳戶轉進投資帳戶的金額，依幣別分開', () => {
    const result = monthlyInvested(
      accounts,
      [
        transfer({}),
        transfer({ id: '2', to_account_id: 'stock', amount: 5000 }),
        transfer({ id: '3', from_account_id: 'etf', to_account_id: 'stock', amount: 999 }), // 投資之間互轉
        transfer({ id: '4', to_account_id: 'bank', from_account_id: 'etf', amount: 777 }), // 贖回
        transfer({ id: '5', transfer_date: '2026-11-30', amount: 123 }), // 上個月
        transfer({ id: '6', to_account_id: 'usd', amount: 300 })
      ],
      '2026-12'
    );
    expect(result).toEqual({ TWD: 15000, USD: 300 });
  });
});

describe('computeAllocation', () => {
  it('美元部位與核心／衛星比例，並對照紀律', () => {
    const balances = new Map([
      ['bank', 400000],
      ['etf', 280000],
      ['stock', 120000],
      ['usd', 5000] // × 32 = 160000
    ]);
    const result = computeAllocation(accounts, balances, 32);
    expect(result.netWorthTWD).toBe(960000);
    expect(result.usdShare).toBeCloseTo(160000 / 960000);
    expect(result.usdStatus).toBe('ok');
    // 核心 = 280000 + 160000，衛星 = 120000
    expect(result.coreShare).toBeCloseTo(440000 / 560000);
    expect(result.coreStatus).toBe('above');
  });

  it('沒有投資帳戶或淨資產為 0 時不給比例', () => {
    const result = computeAllocation([account({ id: 'bank' })], new Map([['bank', 0]]), 32);
    expect(result.usdShare).toBeNull();
    expect(result.coreShare).toBeNull();
  });
});

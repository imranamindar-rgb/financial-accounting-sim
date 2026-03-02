import type {
  AccountDef,
  AccountType,
  Balances,
  EntryLine,
  JournalEntry,
  TransactionTemplate,
} from '@/types'

// Normal side for each account type (debits increase assets/expenses, credits increase liabilities/equity/revenue)
export const NORMAL_SIDES: Record<AccountType, 'debit' | 'credit'> = {
  Asset: 'debit',
  Liability: 'credit',
  Equity: 'credit',
  Revenue: 'credit',
  Expense: 'debit',
}

/**
 * Create a fresh Balances map from chart of accounts (all start at 0).
 */
export function createBalances(chartOfAccounts: AccountDef[]): Balances {
  const balances: Balances = {}
  for (const acct of chartOfAccounts) {
    balances[acct.name] = 0
  }
  return balances
}

/**
 * Apply a journal entry to balances. Returns new Balances (immutable) + change lines.
 * Throws if debits ≠ credits.
 */
export function applyEntry(
  balances: Balances,
  defs: AccountDef[],
  debits: { account: string; amount: number }[],
  credits: { account: string; amount: number }[]
): { balances: Balances; lines: EntryLine[] } {
  const totalDebits = debits.reduce((s, d) => s + d.amount, 0)
  const totalCredits = credits.reduce((s, c) => s + c.amount, 0)
  if (Math.abs(totalDebits - totalCredits) > 0.01) {
    throw new Error(`Entry does not balance: debits=${totalDebits}, credits=${totalCredits}`)
  }

  const defMap = new Map(defs.map(d => [d.name, d]))
  const next = { ...balances }
  const lines: EntryLine[] = []

  for (const { account, amount } of debits) {
    const def = defMap.get(account)
    if (!def) throw new Error(`Account not found: ${account}`)
    const normalSide = NORMAL_SIDES[def.type]
    const before = next[account] ?? 0
    next[account] = normalSide === 'debit' ? before + amount : before - amount
    lines.push({ account, side: 'debit', amount, before, after: next[account] })
  }

  for (const { account, amount } of credits) {
    const def = defMap.get(account)
    if (!def) throw new Error(`Account not found: ${account}`)
    const normalSide = NORMAL_SIDES[def.type]
    const before = next[account] ?? 0
    next[account] = normalSide === 'credit' ? before + amount : before - amount
    lines.push({ account, side: 'credit', amount, before, after: next[account] })
  }

  return { balances: next, lines }
}

/**
 * Execute a transaction template with given params.
 * Returns new balances + journal entry record.
 */
export function executeTransaction(
  balances: Balances,
  defs: AccountDef[],
  template: TransactionTemplate,
  params: Record<string, number>
): { balances: Balances; entry: JournalEntry } {
  const debits = template.debits.map(d => ({ account: d.account, amount: params[d.param] ?? 0 }))
  const credits = template.credits.map(c => ({ account: c.account, amount: params[c.param] ?? 0 }))
  const { balances: next, lines } = applyEntry(balances, defs, debits, credits)
  const entry: JournalEntry = {
    templateId: template.id,
    templateName: template.name,
    params,
    lines,
    timestamp: Date.now(),
  }
  return { balances: next, entry }
}

/**
 * Adjust a single account balance directly (What-If mode).
 */
export function adjustBalance(balances: Balances, account: string, newBalance: number): Balances {
  return { ...balances, [account]: newBalance }
}

/**
 * Check if the accounting equation holds: Total Assets = Total Liabilities + Total Equity.
 */
export function checkEquation(balances: Balances, defs: AccountDef[]): boolean {
  let assets = 0, liabilities = 0, equity = 0
  for (const def of defs) {
    const b = balances[def.name] ?? 0
    if (def.type === 'Asset') assets += b
    else if (def.type === 'Liability') liabilities += b
    else if (def.type === 'Equity') equity += b
  }
  return Math.abs(assets - (liabilities + equity)) < 0.01
}

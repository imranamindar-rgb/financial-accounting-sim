import type {
  AccountDef,
  Balances,
  LineItem,
  BalanceSheetData,
  IncomeStatementData,
  CashFlowData,
  CashFlowItem,
  EquityStatementData,
} from '@/types'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function bal(balances: Balances, name: string): number {
  return balances[name] ?? 0
}

function groupBySubtype(
  defs: AccountDef[],
  balances: Balances
): Record<string, LineItem[]> {
  const groups: Record<string, LineItem[]> = {}
  for (const d of defs) {
    const key = d.subtype || 'unclassified'
    if (!groups[key]) groups[key] = []
    groups[key].push({ name: d.name, balance: bal(balances, d.name), contra: d.contra })
  }
  return groups
}

// ---------------------------------------------------------------------------
// Balance Sheet
// ---------------------------------------------------------------------------

export function generateBalanceSheet(
  defs: AccountDef[],
  balances: Balances
): BalanceSheetData {
  const assets = defs.filter(d => d.type === 'Asset')
  const liabilities = defs.filter(d => d.type === 'Liability')
  const equityAccts = defs.filter(d => d.type === 'Equity')

  const currentAssets = groupBySubtype(assets.filter(a => a.subtype === 'current'), balances)
  const noncurrentAssets = groupBySubtype(assets.filter(a => a.subtype === 'noncurrent'), balances)
  const currentLiabilities = groupBySubtype(liabilities.filter(l => l.subtype === 'current'), balances)
  const noncurrentLiabilities = groupBySubtype(liabilities.filter(l => l.subtype === 'noncurrent'), balances)
  const equity = equityAccts.map(a => ({ name: a.name, balance: bal(balances, a.name), contra: a.contra }))

  const totalCurrentAssets = assets.filter(a => a.subtype === 'current').reduce((s, a) => s + bal(balances, a.name), 0)
  const totalNoncurrentAssets = assets.filter(a => a.subtype === 'noncurrent').reduce((s, a) => s + bal(balances, a.name), 0)
  const totalAssets = totalCurrentAssets + totalNoncurrentAssets
  const totalCurrentLiabilities = liabilities.filter(l => l.subtype === 'current').reduce((s, l) => s + bal(balances, l.name), 0)
  const totalNoncurrentLiabilities = liabilities.filter(l => l.subtype === 'noncurrent').reduce((s, l) => s + bal(balances, l.name), 0)
  const totalLiabilities = totalCurrentLiabilities + totalNoncurrentLiabilities
  const totalEquity = equityAccts.reduce((s, a) => s + bal(balances, a.name), 0)

  return {
    currentAssets, noncurrentAssets, currentLiabilities, noncurrentLiabilities, equity,
    totalCurrentAssets, totalNoncurrentAssets, totalAssets,
    totalCurrentLiabilities, totalNoncurrentLiabilities, totalLiabilities,
    totalEquity, balanced: Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.01,
  }
}

// ---------------------------------------------------------------------------
// Income Statement
// ---------------------------------------------------------------------------

export function generateIncomeStatement(
  defs: AccountDef[],
  balances: Balances
): IncomeStatementData {
  const revenues = defs.filter(d => d.type === 'Revenue')
  const expenses = defs.filter(d => d.type === 'Expense')

  const operatingRevenueDefs = revenues.filter(a => a.subtype === 'operating')
  const otherRevenueDefs = revenues.filter(a => a.subtype === 'other')
  const cogsDefs = expenses.filter(a => a.subtype === 'cogs')
  const operatingExpenseDefs = expenses.filter(a => a.subtype === 'operating')
  const otherExpenseDefs = expenses.filter(a => a.subtype === 'other')
  const taxDefs = expenses.filter(a => a.subtype === 'tax')

  const operatingRevenue = operatingRevenueDefs.map(a => ({ name: a.name, balance: bal(balances, a.name) }))
  const otherRevenue = otherRevenueDefs.map(a => ({ name: a.name, balance: bal(balances, a.name) }))
  const cogsAccounts = cogsDefs.map(a => ({ name: a.name, balance: bal(balances, a.name) }))
  const operatingExpenses = operatingExpenseDefs.map(a => ({ name: a.name, balance: bal(balances, a.name) }))
  const otherExpenseAccounts = otherExpenseDefs.map(a => ({ name: a.name, balance: bal(balances, a.name) }))
  const taxAccounts = taxDefs.map(a => ({ name: a.name, balance: bal(balances, a.name) }))

  const totalRevenue = operatingRevenue.reduce((s, a) => s + a.balance, 0)
  const otherIncomeTotal = otherRevenue.reduce((s, a) => s + a.balance, 0)
  const cogs = cogsAccounts.reduce((s, a) => s + a.balance, 0)
  const totalOperatingExpenses = operatingExpenses.reduce((s, a) => s + a.balance, 0)
  const otherExpensesTotal = otherExpenseAccounts.reduce((s, a) => s + a.balance, 0)
  const taxExpense = taxAccounts.reduce((s, a) => s + a.balance, 0)

  const grossProfit = totalRevenue - cogs
  const operatingIncome = grossProfit - totalOperatingExpenses
  const incomeBeforeTax = operatingIncome + otherIncomeTotal - otherExpensesTotal
  const netIncome = incomeBeforeTax - taxExpense

  return {
    operatingRevenue, otherRevenue, cogsAccounts, operatingExpenses, otherExpenseAccounts, taxAccounts,
    totalRevenue, cogs, grossProfit, totalOperatingExpenses, operatingIncome,
    otherIncome: otherIncomeTotal, otherExpenses: otherExpensesTotal,
    incomeBeforeTax, taxExpense, netIncome,
  }
}

// ---------------------------------------------------------------------------
// Cash Flow Statement — Indirect Method
// ---------------------------------------------------------------------------

export function generateCashFlowStatement(
  defs: AccountDef[],
  balances: Balances,
  beginningBalances: Balances,
  netIncome: number
): CashFlowData {
  const operatingAdjustments: CashFlowItem[] = []
  const investingItems: CashFlowItem[] = []
  const financingItems: CashFlowItem[] = []

  const balanceSheetTypes = new Set(['Asset', 'Liability', 'Equity'])

  for (const def of defs) {
    if (!balanceSheetTypes.has(def.type)) continue
    if (!def.cashFlow || def.cashFlow === 'cash') continue

    const beginBalance = beginningBalances[def.name] ?? 0
    const change = bal(balances, def.name) - beginBalance

    if (change === 0) continue

    if (def.cashFlow === 'operating-adjustment') {
      const impact = def.type === 'Asset' ? -change : change
      operatingAdjustments.push({ account: def.name, change, impact })
    } else if (def.cashFlow === 'operating') {
      const impact = def.type === 'Asset' ? -change : change
      operatingAdjustments.push({ account: def.name, change, impact })
    } else if (def.cashFlow === 'investing') {
      const impact = def.type === 'Asset' ? -change : change
      investingItems.push({ account: def.name, change, impact })
    } else if (def.cashFlow === 'financing') {
      const impact = (def.type === 'Liability' || def.type === 'Equity') ? change : -change
      financingItems.push({ account: def.name, change, impact })
    }
  }

  const operatingAdjustmentTotal = operatingAdjustments.reduce((s, i) => s + i.impact, 0)
  const operatingTotal = netIncome + operatingAdjustmentTotal
  const investingTotal = investingItems.reduce((s, i) => s + i.impact, 0)
  const financingTotal = financingItems.reduce((s, i) => s + i.impact, 0)
  const netChange = operatingTotal + investingTotal + financingTotal

  return {
    method: 'indirect',
    netIncome,
    operatingAdjustments,
    operatingTotal,
    investingItems,
    investingTotal,
    financingItems,
    financingTotal,
    netChange,
  }
}

// ---------------------------------------------------------------------------
// Cash Flow Statement — Direct Method
// ---------------------------------------------------------------------------

export function generateCashFlowDirect(
  defs: AccountDef[],
  balances: Balances,
  beginningBalances: Balances
): CashFlowData {
  function b(name: string) { return bal(balances, name) }
  function bb(name: string) { return beginningBalances[name] ?? 0 }
  function chg(name: string) { return b(name) - bb(name) }

  const salesRevenue = b('Sales Revenue')
  const serviceRevenue = b('Service Revenue')
  const totalOperatingRevenue = salesRevenue + serviceRevenue

  const arChange = chg('Accounts Receivable')
  const allowanceChange = chg('Allowance for Doubtful Accounts')
  const unearnedChange = chg('Unearned Revenue')
  const cashFromCustomers = totalOperatingRevenue - arChange - allowanceChange + unearnedChange

  const cogsBalance = b('Cost of Goods Sold')
  const inventoryChange = chg('Inventory')
  const apChange = chg('Accounts Payable')
  const cashToSuppliers = -(cogsBalance + inventoryChange - apChange)

  const opExpenseDefs = defs.filter(d => d.type === 'Expense' && d.subtype === 'operating')
  let totalOpEx = 0
  for (const d of opExpenseDefs) {
    if (d.name === 'Depreciation Expense' || d.name === 'Amortisation Expense') continue
    totalOpEx += b(d.name)
  }

  const salariesPayableChange = chg('Salaries Payable')
  const interestPayableChange = chg('Interest Payable')
  const taxPayableChange = chg('Tax Payable')
  const gstPayableChange = chg('GST Payable')
  const prepaidChange = chg('Prepaid Expenses')
  const suppliesChange = chg('Supplies')
  const accruedLiabChange = salariesPayableChange + interestPayableChange + taxPayableChange + gstPayableChange
  const cashForOpExpenses = -(totalOpEx - accruedLiabChange + prepaidChange + suppliesChange)

  const otherRevenueDefs = defs.filter(d => d.type === 'Revenue' && d.subtype === 'other')
  const otherExpenseDefs = defs.filter(d => d.type === 'Expense' && d.subtype === 'other')
  const taxDefs = defs.filter(d => d.type === 'Expense' && d.subtype === 'tax')
  const otherRevenueTotal = otherRevenueDefs.reduce((s, d) => s + b(d.name), 0)
  const otherExpenseTotal = otherExpenseDefs.reduce((s, d) => s + b(d.name), 0)
  const taxTotal = taxDefs.reduce((s, d) => s + b(d.name), 0)

  const interestExpense = b('Interest Expense')
  const cashInterest = -(interestExpense - interestPayableChange)
  const cashTax = -(taxTotal - taxPayableChange)

  const operatingItems: CashFlowItem[] = [
    { account: 'Cash received from customers', impact: cashFromCustomers },
    { account: 'Cash paid to suppliers', impact: cashToSuppliers },
    { account: 'Cash paid for operating expenses', impact: cashForOpExpenses },
  ]
  if (interestExpense !== 0 || interestPayableChange !== 0) {
    operatingItems.push({ account: 'Interest paid', impact: cashInterest })
  }
  if (taxTotal !== 0 || taxPayableChange !== 0) {
    operatingItems.push({ account: 'Income tax paid', impact: cashTax })
  }
  if (otherRevenueTotal !== 0) {
    operatingItems.push({ account: 'Other income received', impact: otherRevenueTotal })
  }
  const otherNonInterest = otherExpenseTotal - interestExpense
  if (otherNonInterest !== 0) {
    operatingItems.push({ account: 'Other expenses paid', impact: -otherNonInterest })
  }

  const operatingTotal = operatingItems.reduce((s, i) => s + i.impact, 0)
  const investingItems: CashFlowItem[] = []
  const financingItems: CashFlowItem[] = []

  for (const def of defs) {
    if (!['Asset', 'Liability', 'Equity'].includes(def.type)) continue
    if (!def.cashFlow || def.cashFlow === 'cash') continue
    if (def.cashFlow === 'operating' || def.cashFlow === 'operating-adjustment') continue

    const change = b(def.name) - bb(def.name)
    if (change === 0) continue

    if (def.cashFlow === 'investing') {
      investingItems.push({ account: def.name, change, impact: def.type === 'Asset' ? -change : change })
    } else if (def.cashFlow === 'financing') {
      const impact = (def.type === 'Liability' || def.type === 'Equity') ? change : -change
      financingItems.push({ account: def.name, change, impact })
    }
  }

  const investingTotal = investingItems.reduce((s, i) => s + i.impact, 0)
  const financingTotal = financingItems.reduce((s, i) => s + i.impact, 0)
  const netChange = operatingTotal + investingTotal + financingTotal

  return {
    method: 'direct',
    operatingItems,
    operatingTotal,
    investingItems,
    investingTotal,
    financingItems,
    financingTotal,
    netChange,
  }
}

// ---------------------------------------------------------------------------
// Equity Statement
// ---------------------------------------------------------------------------

export function generateEquityStatement(
  defs: AccountDef[],
  balances: Balances,
  beginningBalances: Balances,
  netIncome: number
): EquityStatementData {
  const equityDefs = defs.filter(d => d.type === 'Equity')
  const accounts = equityDefs.map(d => {
    const beginning = beginningBalances[d.name] ?? 0
    const ending = bal(balances, d.name)
    return { name: d.name, beginning, change: ending - beginning, ending, contra: d.contra }
  })
  return {
    accounts,
    netIncome,
    totalBeginning: accounts.reduce((s, a) => s + a.beginning, 0),
    totalEnding: accounts.reduce((s, a) => s + a.ending, 0),
  }
}

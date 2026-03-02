// Account types matching the engine's NORMAL_SIDES
export type AccountType = 'Asset' | 'Liability' | 'Equity' | 'Revenue' | 'Expense'
export type NormalSide = 'debit' | 'credit'
export type CashFlowCategory =
  | 'cash'
  | 'operating'
  | 'investing'
  | 'financing'
  | 'operating-adjustment'

// From CHART_OF_ACCOUNTS — static metadata, never changes
export interface AccountDef {
  name: string
  type: AccountType
  subtype: string // 'current', 'noncurrent', 'contributed', 'retained', etc.
  contra?: boolean
  cashFlow?: CashFlowCategory
}

// Runtime balance state — key = account name, value = current balance
export type Balances = Record<string, number>

// A single line in a journal entry template
export interface JournalLine {
  account: string
  param: string
}

// A transaction template parameter definition
export interface TransactionParam {
  key: string
  label: string
  type: 'number'
  min?: number
  max?: number
  step?: number
  default?: number
}

// A transaction template (from TRANSACTION_TEMPLATES)
export interface TransactionTemplate {
  id: string
  name: string
  description: string
  chapter: number
  topic: string
  debits: JournalLine[]
  credits: JournalLine[]
  params: TransactionParam[]
  cashFlowCategory: string
  explanation: string
}

// A single line in a recorded journal entry
export interface EntryLine {
  account: string
  side: 'debit' | 'credit'
  amount: number
  before: number
  after: number
}

// A recorded journal entry (for history + display)
export interface JournalEntry {
  templateId: string
  templateName: string
  params: Record<string, number>
  lines: EntryLine[]
  timestamp: number
}

// Statement output types
export interface LineItem {
  name: string
  balance: number
  contra?: boolean
}

export interface BalanceSheetData {
  currentAssets: Record<string, LineItem[]>
  noncurrentAssets: Record<string, LineItem[]>
  currentLiabilities: Record<string, LineItem[]>
  noncurrentLiabilities: Record<string, LineItem[]>
  equity: LineItem[]
  totalCurrentAssets: number
  totalNoncurrentAssets: number
  totalAssets: number
  totalCurrentLiabilities: number
  totalNoncurrentLiabilities: number
  totalLiabilities: number
  totalEquity: number
  balanced: boolean
}

export interface IncomeStatementData {
  operatingRevenue: LineItem[]
  otherRevenue: LineItem[]
  cogsAccounts: LineItem[]
  operatingExpenses: LineItem[]
  otherExpenseAccounts: LineItem[]
  taxAccounts: LineItem[]
  totalRevenue: number
  cogs: number
  grossProfit: number
  totalOperatingExpenses: number
  operatingIncome: number
  otherIncome: number
  otherExpenses: number
  incomeBeforeTax: number
  taxExpense: number
  netIncome: number
}

export interface CashFlowItem {
  account: string
  change?: number
  impact: number
}

export interface CashFlowData {
  method: 'indirect' | 'direct'
  // Indirect method fields
  netIncome?: number
  operatingAdjustments?: CashFlowItem[]
  // Direct method fields
  operatingItems?: CashFlowItem[]
  // Shared
  operatingTotal: number
  investingItems: CashFlowItem[]
  investingTotal: number
  financingItems: CashFlowItem[]
  financingTotal: number
  netChange: number
}

export interface EquityAccount {
  name: string
  beginning: number
  change: number
  ending: number
  contra?: boolean
}

export interface EquityStatementData {
  accounts: EquityAccount[]
  netIncome: number
  totalBeginning: number
  totalEnding: number
}

// Insight narrative types
export interface InsightStep {
  type: 'journal' | 'account' | 'statement' | 'cashflow' | 'principle'
  summary: string
  detail: string
}

export interface InsightResult {
  title: string
  steps: InsightStep[]
  summary: string
}

// Sensitivity slider state
export interface Sensitivities {
  revenueScale: number    // 0.5–1.5, default 1.0
  cogsPercent: number     // 0.2–0.8
  opexScale: number       // 0.5–1.5, default 1.0
  interestRate: number    // 0–0.15
  taxRate: number         // 0–0.4
}

// Topic metadata
export interface Topic {
  id: string
  label: string
  chapter: number
}

// Sample company
export interface SampleCompany {
  name: string
  ticker?: string
  industry?: string
  scale?: 'millions' | 'thousands' | 'units'
  description?: string
  stockPrice?: number
  sharesOutstanding?: number
  balances: Partial<Balances>
}

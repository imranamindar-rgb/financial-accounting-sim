import type { AccountDef, EntryLine, InsightResult, InsightStep, TransactionTemplate } from '@/types'
import { NORMAL_SIDES } from './accountingEngine'

const ACCOUNT_TYPE_EXPLANATIONS: Record<string, string> = {
  Asset: 'Assets are resources owned by the company. They have a normal debit balance, meaning debits increase them and credits decrease them.',
  Liability: 'Liabilities are obligations the company owes. They have a normal credit balance, meaning credits increase them and debits decrease them.',
  Equity: "Equity represents the owners' residual interest. It has a normal credit balance, meaning credits increase it and debits decrease it.",
  Revenue: 'Revenue accounts track income earned. They have a normal credit balance and increase equity through net income.',
  Expense: 'Expense accounts track costs incurred. They have a normal debit balance and decrease equity through net income.',
}

const STATEMENT_MAP: Record<string, string> = {
  Asset: 'Balance Sheet',
  Liability: 'Balance Sheet',
  Equity: 'Balance Sheet',
  Revenue: 'Income Statement',
  Expense: 'Income Statement',
}

const CASH_FLOW_EXPLANATIONS: Record<string, string> = {
  operating: "Operating activities relate to the company's core business operations — selling goods, providing services, and paying operating expenses.",
  investing: 'Investing activities involve buying or selling long-term assets like equipment, buildings, or investments.',
  financing: 'Financing activities involve raising capital from owners or creditors, and repaying those obligations — issuing stock, borrowing, paying dividends.',
}

function fmt(amount: number): string {
  const rounded = Math.round(amount)
  if (rounded < 0) return '(' + Math.abs(rounded).toLocaleString('en-US') + ')'
  return rounded.toLocaleString('en-US')
}

function signedFmt(amount: number): string {
  const prefix = amount >= 0 ? '+' : ''
  return prefix + fmt(amount)
}

interface ManifestItem extends EntryLine {
  delta: number
}

export function generateInsight(
  template: TransactionTemplate,
  params: Record<string, number>,
  lines: EntryLine[],
  defs: AccountDef[]
): InsightResult {
  const defMap = new Map(defs.map(d => [d.name, d]))
  const manifest: ManifestItem[] = lines.map(l => ({ ...l, delta: l.after - l.before }))
  const steps: InsightStep[] = []

  // Step 1: Journal Entry
  const debitLines = template.debits.map(d => `Debit ${d.account} $${fmt(params[d.param])}`).join(', ')
  const creditLines = template.credits.map(c => `Credit ${c.account} $${fmt(params[c.param])}`).join(', ')
  const totalAmount = template.debits.reduce((s, d) => s + (params[d.param] ?? 0), 0)

  steps.push({
    type: 'journal',
    summary: `Journal Entry: ${debitLines} / ${creditLines}`,
    detail:
      `A journal entry is the first step in recording a transaction. Every entry must have equal debits and credits (double-entry bookkeeping). In this entry:\n\n` +
      template.debits.map(d => `  - Debit ${d.account}: increases this account by $${fmt(params[d.param])}`).join('\n') +
      '\n' +
      template.credits.map(c => `  - Credit ${c.account}: increases this account by $${fmt(params[c.param])}`).join('\n') +
      `\n\nTotal debits = Total credits = $${fmt(totalAmount)}. The accounting equation stays balanced.`,
  })

  // Steps 2+: Per-account impact
  const statementImpacts: Record<string, ManifestItem[]> = { 'Balance Sheet': [], 'Income Statement': [] }

  for (const change of manifest) {
    const def = defMap.get(change.account)
    if (!def) continue

    const direction = change.delta > 0 ? 'increased' : 'decreased'
    const sideAction = change.side === 'debit' ? 'debited' : 'credited'
    const statement = STATEMENT_MAP[def.type]
    const article = def.type === 'Asset' || def.type === 'Equity' ? 'an' : 'a'
    const normalSide = NORMAL_SIDES[def.type]

    steps.push({
      type: 'account',
      summary: `${change.account} ${direction} by $${fmt(Math.abs(change.delta))} (${def.type.toLowerCase()}, normal ${normalSide} balance)`,
      detail:
        `${change.account} is ${article} ${def.type} account. ${ACCOUNT_TYPE_EXPLANATIONS[def.type]}\n\n` +
        `This account was ${sideAction}, which ${direction} it by $${fmt(Math.abs(change.delta))}. ` +
        `Balance moved from $${fmt(change.before)} to $${fmt(change.after)}.\n\n` +
        `This change appears on the ${statement}.`,
    })

    if (statement && statement in statementImpacts) {
      statementImpacts[statement].push(change)
    }
  }

  // Statement impact steps
  for (const [statement, changes] of Object.entries(statementImpacts)) {
    if (changes.length === 0) continue

    const parts = changes.map(c => {
      const dir = c.delta > 0 ? 'increased' : 'decreased'
      return `${c.account} ${dir} by $${fmt(Math.abs(c.delta))}`
    })

    let detailText = `On the ${statement}:\n\n`
    for (const c of changes) {
      const def = defMap.get(c.account)
      if (!def) continue
      detailText += `  - ${c.account} (${def.type}): ${c.delta > 0 ? 'increased' : 'decreased'} from $${fmt(c.before)} to $${fmt(c.after)}\n`
    }

    if (statement === 'Balance Sheet') {
      detailText += '\nThe accounting equation (Assets = Liabilities + Equity) must remain balanced after every transaction.'
    } else {
      detailText += '\nChanges to revenue and expense accounts affect Net Income, which ultimately flows to Retained Earnings on the Balance Sheet.'
    }

    steps.push({
      type: 'statement',
      summary: `${statement}: ${parts.join('; ')}`,
      detail: detailText,
    })
  }

  // Cash flow impact
  if (template.cashFlowCategory) {
    const category = template.cashFlowCategory
    const categoryLabel = category.charAt(0).toUpperCase() + category.slice(1)
    const cashChange = manifest.find(c => c.account === 'Cash')
    const cashText = cashChange
      ? `Cash ${cashChange.delta > 0 ? 'increased' : 'decreased'} by $${fmt(Math.abs(cashChange.delta))}.`
      : 'No direct cash impact in this entry (non-cash transaction).'
    const explanation = CASH_FLOW_EXPLANATIONS[category] ?? ''

    steps.push({
      type: 'cashflow',
      summary: `Cash Flow: ${categoryLabel} activities. ${cashText}`,
      detail:
        `${explanation}\n\n${cashText}\n\n` +
        (cashChange
          ? `This cash ${cashChange.delta > 0 ? 'inflow' : 'outflow'} is classified as a${category === 'operating' ? 'n' : ''} ${category} activity on the Cash Flow Statement.`
          : `Although no cash moved, this transaction may affect the Cash Flow Statement through adjustments (e.g., adding back non-cash expenses under the indirect method).`),
    })
  }

  // Accounting principle
  steps.push({
    type: 'principle',
    summary: `Principle: ${template.explanation.split('.')[0]}.`,
    detail: template.explanation,
  })

  // Net effect summary
  const assetNet = manifest.filter(c => defMap.get(c.account)?.type === 'Asset').reduce((s, c) => s + c.delta, 0)
  const liabNet = manifest.filter(c => defMap.get(c.account)?.type === 'Liability').reduce((s, c) => s + c.delta, 0)
  const equityNet = manifest.filter(c => defMap.get(c.account)?.type === 'Equity').reduce((s, c) => s + c.delta, 0)
  const revNet = manifest.filter(c => defMap.get(c.account)?.type === 'Revenue').reduce((s, c) => s + c.delta, 0)
  const expNet = manifest.filter(c => defMap.get(c.account)?.type === 'Expense').reduce((s, c) => s + c.delta, 0)

  const summaryParts: string[] = []
  if (assetNet !== 0) summaryParts.push(`Assets ${signedFmt(assetNet)}`)
  if (liabNet !== 0) summaryParts.push(`Liabilities ${signedFmt(liabNet)}`)
  if (equityNet !== 0) summaryParts.push(`Equity ${signedFmt(equityNet)}`)
  if (revNet !== 0) summaryParts.push(`Revenue ${signedFmt(revNet)}`)
  if (expNet !== 0) summaryParts.push(`Expenses ${signedFmt(expNet)}`)

  return {
    title: `Transaction Insight: ${template.name}`,
    steps,
    summary: `Net effect: ${summaryParts.join(', ')}. A = L + E remains balanced.`,
  }
}

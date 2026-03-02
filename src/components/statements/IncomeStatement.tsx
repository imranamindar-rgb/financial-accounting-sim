import type { IncomeStatementData, LineItem } from '@/types'
import { formatCurrency } from '@/lib/format'

function LineItemRow({ item }: { item: LineItem }) {
  return (
    <div className="line-item indent" data-account={item.name}>
      <span className="account-name">{item.name}</span>
      <span className="account-value">{formatCurrency(item.balance)}</span>
    </div>
  )
}

function ComputedRow({ label, value, classes = [] }: { label: string; value: number; classes?: string[] }) {
  return (
    <div className={['line-item', 'section-total', ...classes].join(' ')}>
      <span className="account-name">{label}</span>
      <span className="account-value">{formatCurrency(value)}</span>
    </div>
  )
}

function SectionHeader({ label }: { label: string }) {
  return (
    <div className="line-item section-header">
      <span className="account-name">{label}</span>
    </div>
  )
}

interface Props {
  data: IncomeStatementData
  scaleLabel: string
}

export function IncomeStatement({ data, scaleLabel }: Props) {
  return (
    <div className="statement-content" id="income-statement-content">
      <SectionHeader label={`Revenue${scaleLabel}`} />
      {data.operatingRevenue.map(item => <LineItemRow key={item.name} item={item} />)}
      <ComputedRow label="Total Operating Revenue" value={data.totalRevenue} />

      <SectionHeader label="Cost of Goods Sold" />
      {data.cogsAccounts.map(item => <LineItemRow key={item.name} item={item} />)}
      <ComputedRow label="Gross Profit" value={data.grossProfit} classes={['gross-profit']} />

      <SectionHeader label="Operating Expenses" />
      {data.operatingExpenses.map(item => <LineItemRow key={item.name} item={item} />)}
      <ComputedRow label="Total Operating Expenses" value={data.totalOperatingExpenses} />
      <ComputedRow label="Operating Income" value={data.operatingIncome} classes={['operating-income']} />

      {(data.otherRevenue.length > 0 || data.otherExpenseAccounts.length > 0) && (
        <>
          <SectionHeader label="Other Income / Expenses" />
          {data.otherRevenue.map(item => <LineItemRow key={item.name} item={item} />)}
          {data.otherExpenseAccounts.map(item => <LineItemRow key={item.name} item={item} />)}
        </>
      )}

      <ComputedRow label="Income Before Tax" value={data.incomeBeforeTax} />

      <SectionHeader label="Tax" />
      {data.taxAccounts.map(item => <LineItemRow key={item.name} item={item} />)}

      <ComputedRow
        label="Net Income"
        value={data.netIncome}
        classes={['grand-total', data.netIncome >= 0 ? 'net-income-positive' : 'net-income-negative']}
      />
    </div>
  )
}

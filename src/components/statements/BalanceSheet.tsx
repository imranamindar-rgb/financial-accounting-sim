import type { BalanceSheetData, LineItem } from '@/types'
import { formatCurrency } from '@/lib/format'

function LineItemRow({ item }: { item: LineItem }) {
  return (
    <div
      className={`line-item indent${item.contra ? ' contra-account' : ''}`}
      data-account={item.name}
      title={item.contra ? 'Contra account — reduces the balance of its parent account' : undefined}
    >
      <span className="account-name">
        {item.name}
        {item.contra && <span className="contra-label"> (contra)</span>}
      </span>
      <span className="account-value clickable-number" data-account={item.name}>
        {formatCurrency(item.balance)}
      </span>
    </div>
  )
}

function SectionTotal({ label, value, classes = [] }: { label: string; value: number; classes?: string[] }) {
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
  data: BalanceSheetData
  scaleLabel: string
}

export function BalanceSheet({ data, scaleLabel }: Props) {
  return (
    <div className="statement-content" id="balance-sheet-content">
      <SectionHeader label={`Assets${scaleLabel}`} />

      <SectionHeader label="Current Assets" />
      {Object.values(data.currentAssets).flat().map(item => (
        <LineItemRow key={item.name} item={item} />
      ))}
      <SectionTotal label="Total Current Assets" value={data.totalCurrentAssets} />

      <SectionHeader label="Non-Current Assets" />
      {Object.values(data.noncurrentAssets).flat().map(item => (
        <LineItemRow key={item.name} item={item} />
      ))}
      <SectionTotal label="Total Non-Current Assets" value={data.totalNoncurrentAssets} />
      <SectionTotal label="TOTAL ASSETS" value={data.totalAssets} classes={['grand-total']} />

      <SectionHeader label={`Liabilities${scaleLabel}`} />

      <SectionHeader label="Current Liabilities" />
      {Object.values(data.currentLiabilities).flat().map(item => (
        <LineItemRow key={item.name} item={item} />
      ))}
      <SectionTotal label="Total Current Liabilities" value={data.totalCurrentLiabilities} />

      <SectionHeader label="Non-Current Liabilities" />
      {Object.values(data.noncurrentLiabilities).flat().map(item => (
        <LineItemRow key={item.name} item={item} />
      ))}
      <SectionTotal label="Total Non-Current Liabilities" value={data.totalNoncurrentLiabilities} />
      <SectionTotal label="TOTAL LIABILITIES" value={data.totalLiabilities} classes={['grand-total']} />

      <SectionHeader label={`Equity${scaleLabel}`} />
      {data.equity.map(item => (
        <LineItemRow key={item.name} item={item} />
      ))}
      <SectionTotal label="TOTAL EQUITY" value={data.totalEquity} classes={['grand-total']} />

      <SectionTotal
        label="TOTAL LIABILITIES + EQUITY"
        value={data.totalLiabilities + data.totalEquity}
        classes={['grand-total', data.balanced ? 'balanced' : 'unbalanced']}
      />
    </div>
  )
}

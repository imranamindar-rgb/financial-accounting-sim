import type { CashFlowData, CashFlowItem } from '@/types'
import { formatCurrency } from '@/lib/format'

function CashFlowRow({ item }: { item: CashFlowItem }) {
  return (
    <div className="line-item indent" data-account={item.account}>
      <span className="account-name">{item.account}</span>
      <span className={`account-value ${item.impact >= 0 ? 'positive' : 'negative'}`}>
        {formatCurrency(item.impact)}
      </span>
    </div>
  )
}

function SectionTotal({ label, value }: { label: string; value: number }) {
  return (
    <div className="line-item section-total">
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
  data: CashFlowData
  scaleLabel: string
}

export function CashFlow({ data, scaleLabel }: Props) {
  return (
    <div className="statement-content" id="cash-flow-content">
      <SectionHeader label={`Operating Activities${scaleLabel}`} />

      {data.method === 'indirect' && (
        <>
          {data.netIncome !== undefined && (
            <div className="line-item indent">
              <span className="account-name">Net Income</span>
              <span className="account-value">{formatCurrency(data.netIncome)}</span>
            </div>
          )}
          {(data.operatingAdjustments ?? []).map(item => (
            <CashFlowRow key={item.account} item={item} />
          ))}
        </>
      )}

      {data.method === 'direct' && (
        <>
          {(data.operatingItems ?? []).map(item => (
            <CashFlowRow key={item.account} item={item} />
          ))}
        </>
      )}

      <SectionTotal label="Net Cash from Operating Activities" value={data.operatingTotal} />

      <SectionHeader label="Investing Activities" />
      {data.investingItems.map(item => (
        <CashFlowRow key={item.account} item={item} />
      ))}
      <SectionTotal label="Net Cash from Investing Activities" value={data.investingTotal} />

      <SectionHeader label="Financing Activities" />
      {data.financingItems.map(item => (
        <CashFlowRow key={item.account} item={item} />
      ))}
      <SectionTotal label="Net Cash from Financing Activities" value={data.financingTotal} />

      <div className="line-item grand-total">
        <span className="account-name">Net Change in Cash</span>
        <span className="account-value">{formatCurrency(data.netChange)}</span>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { useSimulatorStore } from '@/store/simulatorStore'
import { CHART_OF_ACCOUNTS } from '@/data/chartOfAccounts'
import { generateBalanceSheet, generateIncomeStatement } from '@/engines/statements'
import { formatCurrency } from '@/lib/format'

type InventoryMethod = 'fifo-lifo' | 'fifo-avg' | 'lifo-avg'
type DeprMethod = 'sl-ddb' | 'sl-only' | 'ddb-only'

interface ComparisonRow {
  label: string
  a: number
  b: number
}

function runComparison(
  balances: Record<string, number>,
  invMethod: InventoryMethod,
  deprMethod: DeprMethod
) {
  const bs = generateBalanceSheet(CHART_OF_ACCOUNTS, balances)
  const is = generateIncomeStatement(CHART_OF_ACCOUNTS, balances)

  const currentCOGS = is.cogs
  const currentNetIncome = is.netIncome
  const currentAssets = bs.totalAssets

  let inventoryBalance = 0
  for (const items of Object.values(bs.currentAssets)) {
    for (const item of items) {
      if (item.name === 'Inventory') inventoryBalance = item.balance
    }
  }

  let deprBalance = 0
  for (const item of is.operatingExpenses) {
    if (item.name === 'Depreciation Expense') deprBalance = item.balance
  }

  // Inventory method comparison
  let methodA: string, methodB: string
  let cogsA: number, cogsB: number
  let invA: number, invB: number
  const cogsAdjFactor = 0.08

  if (invMethod === 'fifo-lifo') {
    methodA = 'FIFO'; methodB = 'LIFO'
    cogsA = currentCOGS * (1 - cogsAdjFactor)
    cogsB = currentCOGS * (1 + cogsAdjFactor)
    invA = inventoryBalance * (1 + cogsAdjFactor)
    invB = inventoryBalance * (1 - cogsAdjFactor)
  } else if (invMethod === 'fifo-avg') {
    methodA = 'FIFO'; methodB = 'Weighted Avg'
    cogsA = currentCOGS * (1 - cogsAdjFactor)
    cogsB = currentCOGS * (1 + cogsAdjFactor / 2)
    invA = inventoryBalance * (1 + cogsAdjFactor)
    invB = inventoryBalance * (1 - cogsAdjFactor / 2)
  } else {
    methodA = 'LIFO'; methodB = 'Weighted Avg'
    cogsA = currentCOGS * (1 + cogsAdjFactor)
    cogsB = currentCOGS * (1 + cogsAdjFactor / 2)
    invA = inventoryBalance * (1 - cogsAdjFactor)
    invB = inventoryBalance * (1 - cogsAdjFactor / 2)
  }

  const gpA = is.totalRevenue - cogsA
  const gpB = is.totalRevenue - cogsB

  // Depreciation method comparison
  let deprLabelA: string, deprLabelB: string
  let deprA: number, deprB: number

  if (deprMethod === 'sl-ddb') {
    deprLabelA = 'Straight-Line'; deprLabelB = 'Double-Declining'
    deprA = deprBalance; deprB = deprBalance * 2
  } else if (deprMethod === 'sl-only') {
    deprLabelA = 'Straight-Line'; deprLabelB = 'Straight-Line'
    deprA = deprBalance; deprB = deprBalance
  } else {
    deprLabelA = 'Double-Declining'; deprLabelB = 'Double-Declining'
    deprA = deprBalance * 2; deprB = deprBalance * 2
  }

  const niA = currentNetIncome - (cogsA - currentCOGS) - (deprA - deprBalance)
  const niB = currentNetIncome - (cogsB - currentCOGS) - (deprB - deprBalance)
  const assetsA = currentAssets + (invA - inventoryBalance) - (deprA - deprBalance)
  const assetsB = currentAssets + (invB - inventoryBalance) - (deprB - deprBalance)

  const rows: ComparisonRow[] = [
    { label: 'COGS', a: cogsA, b: cogsB },
    { label: 'Gross Profit', a: gpA, b: gpB },
    { label: 'Depreciation Expense', a: deprA, b: deprB },
    { label: 'Net Income', a: niA, b: niB },
    { label: 'Inventory', a: invA, b: invB },
    { label: 'Total Assets', a: assetsA, b: assetsB },
  ]

  const roaA = assetsA !== 0 ? (niA / assetsA * 100).toFixed(2) + '%' : 'N/A'
  const roaB = assetsB !== 0 ? (niB / assetsB * 100).toFixed(2) + '%' : 'N/A'
  const gpMarginA = is.totalRevenue !== 0 ? (gpA / is.totalRevenue * 100).toFixed(2) + '%' : 'N/A'
  const gpMarginB = is.totalRevenue !== 0 ? (gpB / is.totalRevenue * 100).toFixed(2) + '%' : 'N/A'
  const netMarginA = is.totalRevenue !== 0 ? (niA / is.totalRevenue * 100).toFixed(2) + '%' : 'N/A'
  const netMarginB = is.totalRevenue !== 0 ? (niB / is.totalRevenue * 100).toFixed(2) + '%' : 'N/A'

  return {
    labelA: `${methodA} / ${deprLabelA}`,
    labelB: `${methodB} / ${deprLabelB}`,
    rows,
    ratios: [
      { name: 'ROA', a: roaA, b: roaB },
      { name: 'Gross Profit Margin', a: gpMarginA, b: gpMarginB },
      { name: 'Net Profit Margin', a: netMarginA, b: netMarginB },
    ],
  }
}

interface Props {
  onClose: () => void
}

export function PolicyModal({ onClose }: Props) {
  const balances = useSimulatorStore(s => s.balances)
  const [invMethod, setInvMethod] = useState<InventoryMethod>('fifo-lifo')
  const [deprMethod, setDeprMethod] = useState<DeprMethod>('sl-ddb')
  const [result, setResult] = useState<ReturnType<typeof runComparison> | null>(null)

  function handleRun() {
    setResult(runComparison(balances, invMethod, deprMethod))
  }

  return (
    <div className="modal-overlay" id="policy-modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="policy-modal" id="policy-modal">
        <div className="policy-modal-header">
          <h3>Accounting Policy Comparison</h3>
          <button className="btn policy-modal-close" onClick={onClose}>&times;</button>
        </div>
        <div className="policy-modal-body">
          <div className="policy-controls">
            <div className="policy-control-group">
              <label htmlFor="policy-inventory">Inventory Method</label>
              <select id="policy-inventory" value={invMethod} onChange={e => setInvMethod(e.target.value as InventoryMethod)}>
                <option value="fifo-lifo">FIFO vs LIFO</option>
                <option value="fifo-avg">FIFO vs Weighted Average</option>
                <option value="lifo-avg">LIFO vs Weighted Average</option>
              </select>
            </div>
            <div className="policy-control-group">
              <label htmlFor="policy-depreciation">Depreciation Method</label>
              <select id="policy-depreciation" value={deprMethod} onChange={e => setDeprMethod(e.target.value as DeprMethod)}>
                <option value="sl-ddb">Straight-Line vs Double-Declining</option>
                <option value="sl-only">Straight-Line only</option>
                <option value="ddb-only">Double-Declining only</option>
              </select>
            </div>
            <button className="btn btn-primary" onClick={handleRun}>Run Comparison</button>
          </div>

          {result && (
            <div id="policy-comparison-results">
              <div className="comparison-section-header">
                {result.labelA} vs {result.labelB}
              </div>
              <table className="comparison-table">
                <thead>
                  <tr>
                    <th>Metric</th>
                    <th>{result.labelA}</th>
                    <th>{result.labelB}</th>
                    <th>Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map(row => {
                    const diff = row.b - row.a
                    return (
                      <tr key={row.label}>
                        <td>{row.label}</td>
                        <td>{formatCurrency(row.a)}</td>
                        <td>{formatCurrency(row.b)}</td>
                        <td className={Math.abs(diff) < 0.5 ? '' : diff > 0 ? 'diff-positive' : 'diff-negative'}>
                          {Math.abs(diff) < 0.5 ? '--' : (diff > 0 ? '+' : '') + formatCurrency(diff)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              <div className="comparison-section-header">Key Ratios</div>
              <table className="comparison-table">
                <thead>
                  <tr>
                    <th>Ratio</th>
                    <th>{result.labelA}</th>
                    <th>{result.labelB}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.ratios.map(r => (
                    <tr key={r.name}>
                      <td>{r.name}</td>
                      <td>{r.a}</td>
                      <td>{r.b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

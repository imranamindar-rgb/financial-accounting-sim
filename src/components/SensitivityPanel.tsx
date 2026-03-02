import { useSimulatorStore } from '@/store/simulatorStore'
import { CHART_OF_ACCOUNTS } from '@/data/chartOfAccounts'
import { generateBalanceSheet, generateIncomeStatement } from '@/engines/statements'
import { formatCurrency } from '@/lib/format'
import type { Balances, Sensitivities } from '@/types'

/** Apply sensitivity overrides to a copy of the balances. */
function applySensitivities(balances: Balances, sens: Sensitivities): Balances {
  const adjusted = { ...balances }
  const defs = CHART_OF_ACCOUNTS

  // Revenue scale
  for (const d of defs) {
    if (d.type === 'Revenue') {
      adjusted[d.name] = (adjusted[d.name] ?? 0) * sens.revenueScale
    }
  }

  // COGS as percentage of adjusted revenue
  const totalRev = defs.filter(d => d.type === 'Revenue').reduce((s, d) => s + (adjusted[d.name] ?? 0), 0)
  const cogs = CHART_OF_ACCOUNTS.find(d => d.name === 'Cost of Goods Sold')
  if (cogs) adjusted['Cost of Goods Sold'] = totalRev * sens.cogsPercent

  // OpEx scale
  for (const d of defs) {
    if (d.type === 'Expense' && d.subtype === 'operating' && d.name !== 'Depreciation Expense') {
      adjusted[d.name] = (adjusted[d.name] ?? 0) * sens.opexScale
    }
  }

  // Interest rate on debt
  const bondsPayable = adjusted['Bonds Payable'] ?? 0
  const notesPayable = adjusted['Notes Payable'] ?? 0
  const totalDebt = bondsPayable + notesPayable
  adjusted['Interest Expense'] = totalDebt * sens.interestRate

  // Tax rate on pre-tax income
  const adjIs = generateIncomeStatement(defs, adjusted)
  adjusted['Tax Expense'] = Math.max(0, adjIs.incomeBeforeTax) * sens.taxRate

  return adjusted
}

interface Slider {
  key: keyof Sensitivities
  label: string
  min: number
  max: number
  step: number
  toDisplay: (v: number) => number
  fromDisplay: (d: number) => number
  unit: string
}

const SLIDERS: Slider[] = [
  { key: 'revenueScale', label: 'Revenue Scale', min: 50, max: 150, step: 1, unit: '%', toDisplay: v => Math.round(v * 100), fromDisplay: d => d / 100 },
  { key: 'cogsPercent', label: 'COGS %', min: 20, max: 80, step: 1, unit: '%', toDisplay: v => Math.round(v * 100), fromDisplay: d => d / 100 },
  { key: 'opexScale', label: 'OpEx Scale', min: 50, max: 150, step: 1, unit: '%', toDisplay: v => Math.round(v * 100), fromDisplay: d => d / 100 },
  { key: 'interestRate', label: 'Interest Rate', min: 0, max: 15, step: 1, unit: '%', toDisplay: v => Math.round(v * 100), fromDisplay: d => d / 100 },
  { key: 'taxRate', label: 'Tax Rate', min: 0, max: 40, step: 1, unit: '%', toDisplay: v => Math.round(v * 100), fromDisplay: d => d / 100 },
]

export function SensitivityPanel() {
  const { sensitivityPanelVisible, sensitivities, balances, setSensitivity, resetSensitivities } = useSimulatorStore()

  if (!sensitivityPanelVisible) return null

  // Compute current + projected statements
  const currentIs = generateIncomeStatement(CHART_OF_ACCOUNTS, balances)
  const currentBs = generateBalanceSheet(CHART_OF_ACCOUNTS, balances)
  const adjBalances = applySensitivities(balances, sensitivities)
  const adjIs = generateIncomeStatement(CHART_OF_ACCOUNTS, adjBalances)
  const adjBs = generateBalanceSheet(CHART_OF_ACCOUNTS, adjBalances)

  const metrics = [
    { label: 'Revenue', current: currentIs.totalRevenue, projected: adjIs.totalRevenue },
    { label: 'Gross Profit', current: currentIs.grossProfit, projected: adjIs.grossProfit },
    { label: 'Operating Income', current: currentIs.operatingIncome, projected: adjIs.operatingIncome },
    { label: 'Net Income', current: currentIs.netIncome, projected: adjIs.netIncome },
    { label: 'Total Assets', current: currentBs.totalAssets, projected: adjBs.totalAssets },
  ]

  return (
    <section className="sensitivity-panel open" id="sensitivity-panel">
      <div className="sensitivity-header">
        <span className="sensitivity-title">Sensitivity Analysis</span>
        <button className="sensitivity-reset-btn" onClick={resetSensitivities}>Reset All</button>
      </div>
      <div className="sensitivity-grid" id="sensitivity-grid">
        {SLIDERS.map(slider => {
          const displayVal = slider.toDisplay(sensitivities[slider.key])
          return (
            <div key={slider.key} className="sensitivity-slider-group">
              <label className="sensitivity-slider-label">{slider.label}</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="range"
                  min={slider.min}
                  max={slider.max}
                  step={slider.step}
                  value={displayVal}
                  onChange={e => setSensitivity(slider.key, slider.fromDisplay(parseFloat(e.target.value)))}
                />
                <span className="sensitivity-slider-value">{displayVal}{slider.unit}</span>
              </div>
            </div>
          )
        })}
      </div>

      {/* Projected impact table */}
      <div style={{ marginTop: '1rem', fontSize: '0.8rem' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: '4px', opacity: 0.6, fontWeight: 500 }}>Metric</th>
              <th style={{ textAlign: 'right', padding: '4px', opacity: 0.6, fontWeight: 500 }}>Current</th>
              <th style={{ textAlign: 'right', padding: '4px', opacity: 0.6, fontWeight: 500 }}>Projected</th>
              <th style={{ textAlign: 'right', padding: '4px', opacity: 0.6, fontWeight: 500 }}>Δ</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map(m => {
              const delta = m.projected - m.current
              const deltaColor = delta > 0 ? '#2D6A4F' : delta < 0 ? '#e74c3c' : 'inherit'
              return (
                <tr key={m.label}>
                  <td style={{ padding: '3px 4px' }}>{m.label}</td>
                  <td style={{ textAlign: 'right', padding: '3px 4px', fontFamily: 'IBM Plex Mono, monospace' }}>{formatCurrency(m.current)}</td>
                  <td style={{ textAlign: 'right', padding: '3px 4px', fontFamily: 'IBM Plex Mono, monospace' }}>{formatCurrency(m.projected)}</td>
                  <td style={{ textAlign: 'right', padding: '3px 4px', fontFamily: 'IBM Plex Mono, monospace', color: deltaColor }}>
                    {delta !== 0 ? (delta > 0 ? '+' : '') + formatCurrency(delta) : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

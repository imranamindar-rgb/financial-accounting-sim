import { useRef } from 'react'
import { useSimulatorStore } from '@/store/simulatorStore'
import { CHART_OF_ACCOUNTS } from '@/data/chartOfAccounts'
import { generateBalanceSheet, generateIncomeStatement } from '@/engines/statements'
import type { BalanceSheetData, IncomeStatementData } from '@/types'

interface Ratio {
  id: string
  name: string
  value: number | null
  formatted: string
  description: string
}

function safeDiv(numerator: number, denominator: number): number | null {
  if (denominator === 0) return null
  return numerator / denominator
}

function fmtRatio(val: number | null, suffix = 'x'): string {
  if (val === null) return 'N/A'
  return val.toFixed(2) + suffix
}

function fmtPct(val: number | null): string {
  if (val === null) return 'N/A'
  return val.toFixed(2) + '%'
}

function calculateRatios(bs: BalanceSheetData, is: IncomeStatementData): Ratio[] {
  let inventoryBalance = 0
  const currentItems = Object.values(bs.currentAssets).flat()
  for (const item of currentItems) {
    if (item.name === 'Inventory') inventoryBalance = item.balance
  }

  const currentRatio = safeDiv(bs.totalCurrentAssets, bs.totalCurrentLiabilities)
  const quickRatio = safeDiv(bs.totalCurrentAssets - inventoryBalance, bs.totalCurrentLiabilities)
  const debtToEquity = safeDiv(bs.totalLiabilities, bs.totalEquity)
  const roa = safeDiv(is.netIncome, bs.totalAssets)
  const roe = safeDiv(is.netIncome, bs.totalEquity)
  const grossMargin = safeDiv(is.grossProfit, is.totalRevenue)
  const netMargin = safeDiv(is.netIncome, is.totalRevenue)
  const assetTurnover = safeDiv(is.totalRevenue, bs.totalAssets)

  return [
    { id: 'current-ratio', name: 'Current Ratio', value: currentRatio, formatted: fmtRatio(currentRatio), description: 'Current Assets / Current Liabilities' },
    { id: 'quick-ratio', name: 'Quick Ratio', value: quickRatio, formatted: fmtRatio(quickRatio), description: '(Current Assets − Inventory) / Current Liabilities' },
    { id: 'debt-to-equity', name: 'Debt-to-Equity', value: debtToEquity, formatted: fmtRatio(debtToEquity), description: 'Total Liabilities / Total Equity' },
    { id: 'roa', name: 'Return on Assets', value: roa !== null ? roa * 100 : null, formatted: fmtPct(roa !== null ? roa * 100 : null), description: 'Net Income / Total Assets' },
    { id: 'roe', name: 'Return on Equity', value: roe !== null ? roe * 100 : null, formatted: fmtPct(roe !== null ? roe * 100 : null), description: 'Net Income / Total Equity' },
    { id: 'gross-margin', name: 'Gross Profit Margin', value: grossMargin !== null ? grossMargin * 100 : null, formatted: fmtPct(grossMargin !== null ? grossMargin * 100 : null), description: 'Gross Profit / Total Revenue' },
    { id: 'net-margin', name: 'Net Profit Margin', value: netMargin !== null ? netMargin * 100 : null, formatted: fmtPct(netMargin !== null ? netMargin * 100 : null), description: 'Net Income / Total Revenue' },
    { id: 'asset-turnover', name: 'Asset Turnover', value: assetTurnover, formatted: fmtRatio(assetTurnover), description: 'Total Revenue / Total Assets' },
  ]
}

export function RatioDashboard() {
  const balances = useSimulatorStore(s => s.balances)
  const prevRatiosRef = useRef<Record<string, number | null>>({})

  const bs = generateBalanceSheet(CHART_OF_ACCOUNTS, balances)
  const is = generateIncomeStatement(CHART_OF_ACCOUNTS, balances)
  const ratios = calculateRatios(bs, is)

  const result = (
    <div className="ratio-dashboard" id="ratio-dashboard">
      <h3>Financial Ratios</h3>
      <div id="ratio-content">
        {ratios.map(ratio => {
          const prev = prevRatiosRef.current[ratio.id]
          let changeClass = ''
          if (prev !== undefined && prev !== null && ratio.value !== null && prev !== ratio.value) {
            changeClass = ratio.value > prev ? 'highlight-increase' : 'highlight-decrease'
          }
          return (
            <div key={ratio.id} className="ratio-card" data-ratio-id={ratio.id}>
              <div className={`ratio-value${changeClass ? ' ' + changeClass : ''}`}>{ratio.formatted}</div>
              <div className="ratio-name">{ratio.name}</div>
              <div className="ratio-description">{ratio.description}</div>
            </div>
          )
        })}
      </div>
    </div>
  )

  // Update previous values after render
  const newPrev: Record<string, number | null> = {}
  for (const r of ratios) newPrev[r.id] = r.value
  prevRatiosRef.current = newPrev

  return result
}

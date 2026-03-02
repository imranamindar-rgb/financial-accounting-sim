import { useEffect, useRef } from 'react'
import { useSimulatorStore } from '@/store/simulatorStore'
import { CHART_OF_ACCOUNTS } from '@/data/chartOfAccounts'
import { generateBalanceSheet, generateIncomeStatement, generateCashFlowStatement, generateEquityStatement } from '@/engines/statements'
import { FlowDiagram, type DiagramStatements } from '@/engines/flowDiagram'

export function FlowDiagramPanel() {
  const containerRef = useRef<HTMLDivElement>(null)
  const diagramRef = useRef<FlowDiagram | null>(null)

  const balances = useSimulatorStore(s => s.balances)
  const beginningBalances = useSimulatorStore(s => s.beginningBalances)
  const lastEntry = useSimulatorStore(s => s.lastEntry)
  const vizMode = useSimulatorStore(s => s.vizMode)

  function buildStatements(): DiagramStatements {
    const is = generateIncomeStatement(CHART_OF_ACCOUNTS, balances)
    const bs = generateBalanceSheet(CHART_OF_ACCOUNTS, balances)
    const cf = generateCashFlowStatement(CHART_OF_ACCOUNTS, balances, beginningBalances, is.netIncome)
    const eq = generateEquityStatement(CHART_OF_ACCOUNTS, balances, beginningBalances, is.netIncome)
    return { balanceSheet: bs, incomeStatement: is, cashFlowStatement: cf, equityStatement: eq }
  }

  // Initialize diagram on mount
  useEffect(() => {
    if (!containerRef.current) return
    const diagram = new FlowDiagram(containerRef.current, CHART_OF_ACCOUNTS)
    diagramRef.current = diagram
    diagram.render(buildStatements())
    return () => {
      diagram.destroy()
      diagramRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Update when balances change (but not last entry — handled below)
  useEffect(() => {
    if (!diagramRef.current) return
    const statements = buildStatements()
    diagramRef.current.update(statements)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [balances, beginningBalances])

  // Animate when a new entry is recorded
  useEffect(() => {
    if (!lastEntry || !diagramRef.current) return
    const statements = buildStatements()
    const manifest = lastEntry.lines.map(l => ({
      account: l.account, before: l.before, after: l.after, delta: l.after - l.before,
    }))
    const autoPlay = vizMode === 'animated'
    diagramRef.current.animateChange(statements, manifest, autoPlay)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastEntry])

  return (
    <section className="flow-diagram-container" ref={containerRef} />
  )
}

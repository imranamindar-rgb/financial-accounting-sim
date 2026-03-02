import { useSimulatorStore } from '@/store/simulatorStore'
import { CHART_OF_ACCOUNTS } from '@/data/chartOfAccounts'
import { SAMPLE_COMPANIES } from '@/data/sampleCompanies'
import {
  generateBalanceSheet,
  generateIncomeStatement,
  generateCashFlowStatement,
  generateCashFlowDirect,
  generateEquityStatement,
} from '@/engines/statements'
import { BalanceSheet } from '@/components/statements/BalanceSheet'
import { IncomeStatement } from '@/components/statements/IncomeStatement'
import { CashFlow } from '@/components/statements/CashFlow'
import { EquityStatement } from '@/components/statements/EquityStatement'
import { FlowDiagramPanel } from '@/components/FlowDiagramPanel'
import { InsightPanel } from '@/components/InsightPanel'
import { TransactionDrawer } from '@/components/TransactionDrawer'
import { SensitivityPanel } from '@/components/SensitivityPanel'
import { RatioDashboard } from '@/components/RatioDashboard'
import { PolicyModal } from '@/components/PolicyModal'

export function StatementsPage() {
  const {
    balances, beginningBalances,
    drawerVisible, setDrawerVisible,
    policyModalVisible, setPolicyModalVisible,
    cashFlowMethod,
    selectedCompany,
  } = useSimulatorStore()

  // Compute statements
  const is = generateIncomeStatement(CHART_OF_ACCOUNTS, balances)
  const bs = generateBalanceSheet(CHART_OF_ACCOUNTS, balances)
  const cf = cashFlowMethod === 'direct'
    ? generateCashFlowDirect(CHART_OF_ACCOUNTS, balances, beginningBalances)
    : generateCashFlowStatement(CHART_OF_ACCOUNTS, balances, beginningBalances, is.netIncome)
  const eq = generateEquityStatement(CHART_OF_ACCOUNTS, balances, beginningBalances, is.netIncome)

  // Scale label for selected company
  const company = SAMPLE_COMPANIES.find(c => c.name === selectedCompany)
  const scaleLabel = company?.scale === 'millions' ? ' ($ in millions)' : ''

  return (
    <div id="tab-statements" className="tab-content active">
      <SensitivityPanel />

      <div className="top-row">
        <FlowDiagramPanel />
        <InsightPanel />
      </div>

      <main className="statements-container">
        <section className="statement-panel" id="panel-balance-sheet">
          <h2 id="h2-balance-sheet">Balance Sheet{scaleLabel}</h2>
          <BalanceSheet data={bs} scaleLabel={scaleLabel} />
        </section>

        <section className="statement-panel" id="panel-income-statement">
          <h2 id="h2-income-statement">Income Statement{scaleLabel}</h2>
          <IncomeStatement data={is} scaleLabel={scaleLabel} />
        </section>

        <section className="statement-panel" id="panel-cash-flow">
          <h2 id="h2-cash-flow">Cash Flow Statement{scaleLabel}</h2>
          <CashFlow data={cf} scaleLabel={scaleLabel} />
        </section>

        <section className="statement-panel" id="panel-equity-statement">
          <h2 id="h2-equity-statement">Statement of Stockholders&apos; Equity{scaleLabel}</h2>
          <EquityStatement data={eq} scaleLabel={scaleLabel} />
        </section>
      </main>

      {drawerVisible && <TransactionDrawer onClose={() => setDrawerVisible(false)} />}

      <RatioDashboard />

      {policyModalVisible && <PolicyModal onClose={() => setPolicyModalVisible(false)} />}
    </div>
  )
}

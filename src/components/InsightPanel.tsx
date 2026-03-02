import { useState } from 'react'
import type { InsightStep } from '@/types'
import { useSimulatorStore } from '@/store/simulatorStore'
import { CHART_OF_ACCOUNTS } from '@/data/chartOfAccounts'
import { TRANSACTION_TEMPLATES } from '@/data/transactions'
import { generateInsight } from '@/engines/insights'

function InsightStepItem({ step, index }: { step: InsightStep; index: number }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="insight-step" data-type={step.type}>
      <div className="step-number">{index + 1}</div>
      <div className="step-content">
        <div className="step-summary">{step.summary}</div>
        <div className={`step-detail${open ? ' open' : ''}`}>{step.detail}</div>
        <button className="step-toggle" onClick={() => setOpen(o => !o)}>
          {open ? 'Show less' : 'Show more'}
        </button>
      </div>
    </div>
  )
}

export function InsightPanel() {
  const lastEntry = useSimulatorStore(s => s.lastEntry)

  if (!lastEntry) {
    return (
      <section className="insight-panel" id="insight-panel">
        <div className="insight-header">
          <h3 className="insight-title">Transaction Insight</h3>
        </div>
        <div className="insight-steps" id="insight-steps">
          <div className="insight-placeholder">
            <div className="insight-placeholder-icon">📊</div>
            <div className="insight-placeholder-text">
              Record a transaction to see step-by-step insights showing how each account and statement is affected.
            </div>
          </div>
        </div>
      </section>
    )
  }

  const template = TRANSACTION_TEMPLATES.find(t => t.id === lastEntry.templateId)
  if (!template) return null

  const insight = generateInsight(template, lastEntry.params, lastEntry.lines, CHART_OF_ACCOUNTS)

  return (
    <section className="insight-panel" id="insight-panel">
      <div className="insight-header">
        <h3 className="insight-title" id="insight-title">{insight.title}</h3>
      </div>
      <div className="insight-steps" id="insight-steps">
        {insight.steps.map((step, i) => (
          <InsightStepItem key={i} step={step} index={i} />
        ))}
      </div>
      <div className="insight-summary" id="insight-summary">{insight.summary}</div>
    </section>
  )
}

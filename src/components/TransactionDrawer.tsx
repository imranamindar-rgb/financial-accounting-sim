import { useState } from 'react'
import { useSimulatorStore } from '@/store/simulatorStore'
import { TRANSACTION_TEMPLATES } from '@/data/transactions'
import { formatCurrency } from '@/lib/format'

interface Props {
  onClose: () => void
}

export function TransactionDrawer({ onClose }: Props) {
  const { selectedTopic, recordTransaction, lastEntry } = useSimulatorStore()
  const [selectedId, setSelectedId] = useState('')
  const [params, setParams] = useState<Record<string, number>>({})

  const templates = selectedTopic
    ? TRANSACTION_TEMPLATES.filter(t => t.topic === selectedTopic)
    : TRANSACTION_TEMPLATES

  const template = TRANSACTION_TEMPLATES.find(t => t.id === selectedId)

  function handleRecord() {
    if (!template) return
    const allFilled = template.params.every(p => (params[p.key] ?? 0) > 0)
    if (!allFilled) return
    recordTransaction(selectedId, params)
    setParams({})
  }

  function handleSelect(id: string) {
    setSelectedId(id)
    setParams({})
  }

  return (
    <aside className="transaction-drawer open" id="transaction-drawer">
      <div className="drawer-header">
        <h3>Record Transaction</h3>
        <button className="btn drawer-close" onClick={onClose} title="Close panel">&times;</button>
      </div>

      <div id="transaction-selector">
        <select
          value={selectedId}
          onChange={e => handleSelect(e.target.value)}
          style={{ width: '100%', marginBottom: '1rem' }}
        >
          <option value="">Select a transaction…</option>
          {templates.map(t => (
            <option key={t.id} value={t.id}>Ch {t.chapter}: {t.name}</option>
          ))}
        </select>
      </div>

      {template && (
        <>
          <div id="transaction-params">
            {template.params.map(p => (
              <div key={p.key} style={{ marginBottom: '0.75rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', marginBottom: '4px', fontWeight: 600 }}>
                  {p.label}
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={params[p.key] ?? ''}
                  onChange={e => setParams(prev => ({ ...prev, [p.key]: parseFloat(e.target.value) || 0 }))}
                  onKeyDown={e => e.key === 'Enter' && handleRecord()}
                  style={{ width: '100%' }}
                />
              </div>
            ))}
          </div>

          <div className="explanation" id="transaction-explanation">
            {template.explanation}
          </div>

          <button className="btn btn-primary" id="btn-record" onClick={handleRecord}>
            Record Entry
          </button>
        </>
      )}

      {lastEntry && (
        <div className="journal-entry" id="journal-entry-display">
          <div className="je-title">{lastEntry.templateName}</div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', marginTop: '0.5rem' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', padding: '2px 4px', opacity: 0.6, fontWeight: 500 }}>Account</th>
                <th style={{ textAlign: 'right', padding: '2px 4px', opacity: 0.6, fontWeight: 500 }}>Debit</th>
                <th style={{ textAlign: 'right', padding: '2px 4px', opacity: 0.6, fontWeight: 500 }}>Credit</th>
              </tr>
            </thead>
            <tbody>
              {lastEntry.lines.map((line, i) => (
                <tr key={i}>
                  <td style={{ padding: '2px 4px', paddingLeft: line.side === 'credit' ? '1.5rem' : '4px' }}>
                    {line.account}
                  </td>
                  <td style={{ textAlign: 'right', padding: '2px 4px', fontFamily: 'IBM Plex Mono, monospace' }}>
                    {line.side === 'debit' ? formatCurrency(line.amount) : ''}
                  </td>
                  <td style={{ textAlign: 'right', padding: '2px 4px', fontFamily: 'IBM Plex Mono, monospace' }}>
                    {line.side === 'credit' ? formatCurrency(line.amount) : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </aside>
  )
}

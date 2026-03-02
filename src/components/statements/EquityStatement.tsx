import type { EquityStatementData } from '@/types'
import { formatCurrency } from '@/lib/format'

interface Props {
  data: EquityStatementData
  scaleLabel: string
}

export function EquityStatement({ data, scaleLabel }: Props) {
  return (
    <div className="statement-content" id="equity-statement-content">
      <div className="line-item section-header">
        <span className="account-name">Statement of Stockholders&apos; Equity{scaleLabel}</span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table className="equity-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: '4px 8px', borderBottom: '1px solid rgba(0,0,0,0.1)' }}>Account</th>
              <th style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid rgba(0,0,0,0.1)' }}>Beginning</th>
              <th style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid rgba(0,0,0,0.1)' }}>Change</th>
              <th style={{ textAlign: 'right', padding: '4px 8px', borderBottom: '1px solid rgba(0,0,0,0.1)' }}>Ending</th>
            </tr>
          </thead>
          <tbody>
            {data.accounts.map(acct => (
              <tr key={acct.name} className={acct.contra ? 'contra-account' : ''}>
                <td style={{ padding: '4px 8px' }}>
                  {acct.name}
                  {acct.contra && <span className="contra-label"> (contra)</span>}
                </td>
                <td style={{ textAlign: 'right', padding: '4px 8px', fontFamily: 'IBM Plex Mono, monospace' }}>
                  {formatCurrency(acct.beginning)}
                </td>
                <td style={{ textAlign: 'right', padding: '4px 8px', fontFamily: 'IBM Plex Mono, monospace', color: acct.change >= 0 ? 'inherit' : '#e74c3c' }}>
                  {acct.change !== 0 ? formatCurrency(acct.change) : '—'}
                </td>
                <td style={{ textAlign: 'right', padding: '4px 8px', fontFamily: 'IBM Plex Mono, monospace' }}>
                  {formatCurrency(acct.ending)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{ borderTop: '2px solid rgba(0,0,0,0.15)', fontWeight: 700 }}>
              <td style={{ padding: '6px 8px' }}>Total Equity</td>
              <td style={{ textAlign: 'right', padding: '6px 8px', fontFamily: 'IBM Plex Mono, monospace' }}>
                {formatCurrency(data.totalBeginning)}
              </td>
              <td style={{ textAlign: 'right', padding: '6px 8px', fontFamily: 'IBM Plex Mono, monospace' }}>
                {formatCurrency(data.totalEnding - data.totalBeginning)}
              </td>
              <td style={{ textAlign: 'right', padding: '6px 8px', fontFamily: 'IBM Plex Mono, monospace' }}>
                {formatCurrency(data.totalEnding)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {data.netIncome !== 0 && (
        <div className="line-item" style={{ marginTop: '1rem', fontSize: '0.82rem', color: '#8B6F5E' }}>
          <span className="account-name">Net Income for period: {formatCurrency(data.netIncome)}</span>
        </div>
      )}
    </div>
  )
}

import { useState } from 'react'
import { SAMPLE_COMPANIES } from '@/data/sampleCompanies'
import type { Balances } from '@/types'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Financials {
  incomeStatement: { totalRevenue: number; costOfRevenue: number; grossProfit: number; operatingExpenses: number; operatingIncome: number; interestExpense: number; netIncome: number; sharesOutstanding: number; eps: number }
  balanceSheet: { cash: number; accountsReceivable: number; inventory: number; totalAssets: number; totalLiabilities: number; longTermDebt: number; totalEquity: number; retainedEarnings: number }
  cashFlow: { operatingCashFlow: number; capitalExpenditures: number; freeCashFlow: number; dividendsPaid: number }
}

interface SubjectCompany {
  name: string; industry: string; stockPrice: number; sharesOutstanding: number; financials: Financials
}

interface Synergy { description: string; amount: number; category: 'cost' | 'revenue'; confidence: 'high' | 'medium' | 'low'; timeline: 1 | 2 | 3 }

type WorkflowStep = 'import' | 'analyze' | 'strategize' | 'structure'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fmtM(n: number, decimals = 0): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: decimals })
}

function defaultFinancials(): Financials {
  return {
    incomeStatement: { totalRevenue: 0, costOfRevenue: 0, grossProfit: 0, operatingExpenses: 0, operatingIncome: 0, interestExpense: 0, netIncome: 0, sharesOutstanding: 0, eps: 0 },
    balanceSheet: { cash: 0, accountsReceivable: 0, inventory: 0, totalAssets: 0, totalLiabilities: 0, longTermDebt: 0, totalEquity: 0, retainedEarnings: 0 },
    cashFlow: { operatingCashFlow: 0, capitalExpenditures: 0, freeCashFlow: 0, dividendsPaid: 0 },
  }
}

function fromCompanyBalances(c: typeof SAMPLE_COMPANIES[0]): SubjectCompany {
  const b = (c.balances ?? {}) as Balances
  const revenue = b['Sales Revenue'] ?? 0
  const cogs = b['Cost of Goods Sold'] ?? 0
  const salaries = b['Salaries Expense'] ?? 0
  const depr = b['Depreciation Expense'] ?? 0
  const intExp = b['Interest Payable'] ?? 0
  const taxExp = b['Tax Expense'] ?? 0
  const totalOpex = salaries + depr
  const operatingIncome = revenue - cogs - totalOpex
  const netIncome = revenue > 0 ? (revenue - cogs - totalOpex - intExp - taxExp) : 0
  const shares = c.sharesOutstanding ?? 0

  const cash = b['Cash'] ?? 0; const ar = b['Accounts Receivable'] ?? 0
  const inv = b['Inventory'] ?? 0; const totalEquity = (b['Common Stock'] ?? 0) + (b['Share Premium'] ?? 0) + (b['Retained Earnings'] ?? 0)
  const longTermDebt = (b['Notes Payable'] ?? 0) + (b['Bonds Payable'] ?? 0)
  const land = b['Land'] ?? 0; const buildings = b['Buildings'] ?? 0; const equip = b['Equipment'] ?? 0
  const accDeprBldg = b['Accumulated Depreciation - Buildings'] ?? 0; const accDeprEquip = b['Accumulated Depreciation - Equipment'] ?? 0
  const goodwill = b['Goodwill'] ?? 0; const intangibles = b['Intangible Assets'] ?? 0
  const prepaid = b['Prepaid Expenses'] ?? 0; const shortTermInv = b['Short-Term Investments'] ?? 0
  const ada = b['Allowance for Doubtful Accounts'] ?? 0; const notes = b['Notes Receivable'] ?? 0
  const totalAssets = cash + shortTermInv + ar + ada + inv + prepaid + notes + land + buildings + accDeprBldg + equip + accDeprEquip + goodwill + intangibles
  const totalLiabilities = totalAssets - totalEquity

  const fin = defaultFinancials()
  fin.incomeStatement = { totalRevenue: revenue, costOfRevenue: cogs, grossProfit: revenue - cogs, operatingExpenses: totalOpex, operatingIncome, interestExpense: intExp, netIncome, sharesOutstanding: shares, eps: shares > 0 ? netIncome / shares : 0 }
  fin.balanceSheet = { cash, accountsReceivable: ar, inventory: inv, totalAssets, totalLiabilities, longTermDebt, totalEquity, retainedEarnings: b['Retained Earnings'] ?? 0 }
  fin.cashFlow = { operatingCashFlow: netIncome + depr, capitalExpenditures: 0, freeCashFlow: netIncome + depr, dividendsPaid: 0 }

  return { name: c.name, industry: c.industry ?? '', stockPrice: c.stockPrice ?? 0, sharesOutstanding: shares, financials: fin }
}

// ---------------------------------------------------------------------------
// Import Step
// ---------------------------------------------------------------------------

type ImportMethod = 'grid' | 'manual'

function ImportStep({ onLoad }: { onLoad: (co: SubjectCompany) => void }) {
  const [method, setMethod] = useState<ImportMethod>('grid')
  const [form, setForm] = useState({ name: '', industry: '', price: '', shares: '', revenue: '', cogs: '', opinc: '', intexp: '', ni: '', cash: '', ar: '', inv: '', assets: '', liab: '', ltd: '', equity: '', ocf: '', capex: '' })

  function loadSample(name: string) {
    const co = SAMPLE_COMPANIES.find(c => c.name === name)
    if (co) onLoad(fromCompanyBalances(co))
  }

  function loadManual() {
    const v = (k: keyof typeof form) => parseFloat(form[k]) || 0
    if (!form.name.trim()) { alert('Enter a company name.'); return }
    const fin = defaultFinancials()
    fin.incomeStatement.totalRevenue = v('revenue'); fin.incomeStatement.costOfRevenue = v('cogs')
    fin.incomeStatement.grossProfit = v('revenue') - v('cogs'); fin.incomeStatement.operatingIncome = v('opinc')
    fin.incomeStatement.interestExpense = v('intexp'); fin.incomeStatement.netIncome = v('ni')
    fin.incomeStatement.sharesOutstanding = v('shares'); fin.incomeStatement.eps = v('shares') > 0 ? v('ni') / v('shares') : 0
    fin.balanceSheet.cash = v('cash'); fin.balanceSheet.accountsReceivable = v('ar'); fin.balanceSheet.inventory = v('inv')
    fin.balanceSheet.totalAssets = v('assets'); fin.balanceSheet.totalLiabilities = v('liab')
    fin.balanceSheet.longTermDebt = v('ltd'); fin.balanceSheet.totalEquity = v('equity')
    fin.cashFlow.operatingCashFlow = v('ocf'); fin.cashFlow.capitalExpenditures = v('capex')
    fin.cashFlow.freeCashFlow = v('ocf') - Math.abs(v('capex'))
    onLoad({ name: form.name.trim(), industry: form.industry.trim(), stockPrice: v('price'), sharesOutstanding: v('shares'), financials: fin })
  }

  function inputField(label: string, key: keyof typeof form, type = 'number') {
    return (
      <div key={key} style={{ marginBottom: '6px' }}>
        <label style={{ fontSize: '0.72rem', color: '#8B6F5E', display: 'block' }}>{label}</label>
        <input type={type} value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
          style={{ width: '100%', padding: '4px 8px', border: '1px solid #E8D5B7', borderRadius: '4px', fontFamily: type === 'number' ? 'IBM Plex Mono, monospace' : 'inherit', fontSize: '0.82rem' }} />
      </div>
    )
  }

  return (
    <div>
      <h3 style={{ fontFamily: 'Playfair Display, Georgia, serif', color: '#4A0A12', marginBottom: '16px' }}>Import Company Data</h3>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
        <div className="ma-section" style={{ cursor: 'pointer', textAlign: 'center', borderColor: method === 'grid' ? '#DAA520' : '#E8D5B7', borderWidth: 2 }} onClick={() => setMethod('grid')}>
          <h4 style={{ marginBottom: '4px' }}>🏢 Sample Company</h4>
          <p style={{ color: '#8B6F5E', fontSize: '0.82rem' }}>Choose from 10 pre-built companies</p>
        </div>
        <div className="ma-section" style={{ cursor: 'pointer', textAlign: 'center', borderColor: method === 'manual' ? '#DAA520' : '#E8D5B7', borderWidth: 2 }} onClick={() => setMethod('manual')}>
          <h4 style={{ marginBottom: '4px' }}>✏️ Manual Entry</h4>
          <p style={{ color: '#8B6F5E', fontSize: '0.82rem' }}>Type in financial figures directly</p>
        </div>
      </div>

      {method === 'grid' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '12px' }}>
          {SAMPLE_COMPANIES.map(co => (
            <div key={co.name} className="ma-section" style={{ cursor: 'pointer', padding: '12px' }} onClick={() => loadSample(co.name)}>
              <div style={{ fontWeight: 700, color: '#4A0A12', fontSize: '0.9rem' }}>{co.name}</div>
              <div style={{ fontSize: '0.75rem', color: '#8B6F5E', margin: '4px 0' }}>{co.industry}</div>
              <div style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: '0.8rem', color: '#3D2B1F' }}>
                ${co.stockPrice} | Rev: ${fmtM((co.balances?.['Sales Revenue'] as number) ?? 0, 0)}M
              </div>
            </div>
          ))}
        </div>
      )}

      {method === 'manual' && (
        <div>
          <div className="ma-section" style={{ marginBottom: '12px' }}>
            <h4>Company Info</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '10px', marginTop: '8px' }}>
              {inputField('Company Name', 'name', 'text')}
              {inputField('Industry', 'industry', 'text')}
              {inputField('Stock Price ($)', 'price')}
              {inputField('Shares Outstanding (M)', 'shares')}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
            <div className="ma-section">
              <h4>Income Statement ($M)</h4>
              {inputField('Revenue', 'revenue')}
              {inputField('Cost of Revenue', 'cogs')}
              {inputField('Operating Income', 'opinc')}
              {inputField('Interest Expense', 'intexp')}
              {inputField('Net Income', 'ni')}
            </div>
            <div className="ma-section">
              <h4>Balance Sheet ($M)</h4>
              {inputField('Cash', 'cash')}
              {inputField('Accounts Receivable', 'ar')}
              {inputField('Inventory', 'inv')}
              {inputField('Total Assets', 'assets')}
              {inputField('Total Liabilities', 'liab')}
              {inputField('Long-Term Debt', 'ltd')}
              {inputField('Total Equity', 'equity')}
            </div>
            <div className="ma-section">
              <h4>Cash Flow ($M)</h4>
              {inputField('Operating Cash Flow', 'ocf')}
              {inputField('Capital Expenditures', 'capex')}
            </div>
          </div>
          <div style={{ textAlign: 'center', marginTop: '16px' }}>
            <button onClick={loadManual} style={{ padding: '10px 32px', background: '#4A0A12', color: '#F5F0E8', border: 'none', borderRadius: '8px', fontFamily: 'Playfair Display, Georgia, serif', fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer' }}>
              Load Company →
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Analyze Step
// ---------------------------------------------------------------------------

function AnalyzeStep({ co }: { co: SubjectCompany }) {
  const [tab, setTab] = useState<'health' | 'valuation'>('health')
  const [dcf, setDcf] = useState({ fcf: Math.round(co.financials.cashFlow.freeCashFlow), growth: 8, wacc: 10, tgr: 2.5 })

  const { incomeStatement: is, balanceSheet: bs, cashFlow: cf } = co.financials
  const rev = is.totalRevenue || 1; const assets = bs.totalAssets || 1; const equity = bs.totalEquity || 1
  const currentAssets = bs.cash + bs.accountsReceivable + bs.inventory
  const currentLiab = bs.totalLiabilities * 0.4 || 1

  function ratioColor(v: number | null, benchmark: number, inverse = false): string {
    if (v === null) return '#4A0A12'
    if (inverse) return v <= benchmark ? '#2D6A4F' : v <= benchmark * 1.5 ? '#DAA520' : '#C0392B'
    return v >= benchmark ? '#2D6A4F' : v >= benchmark * 0.5 ? '#DAA520' : '#C0392B'
  }

  function ratioCard(title: string, items: [string, number | null, number, boolean?][]) {
    return (
      <div className="ma-section">
        <h4>{title}</h4>
        {items.map(([label, val, bench, inv]) => {
          const color = ratioColor(val, bench, inv)
          const suffix = label.includes('%') || label.includes('Margin') || label.includes('ROE') || label.includes('ROA') ? '%' : 'x'
          const display = val !== null && isFinite(val) ? (Math.abs(val) < 100 ? val.toFixed(2) : fmtM(val, 1)) + suffix : '—'
          return (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid rgba(232,213,183,0.3)' }}>
              <span style={{ color: '#3D2B1F', fontSize: '0.82rem' }}>{label}</span>
              <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontWeight: 600, color }}>{display}</span>
            </div>
          )
        })}
      </div>
    )
  }

  // DCF computation
  const g = dcf.growth / 100; const wacc = dcf.wacc / 100; const tgr = dcf.tgr / 100
  const valid = wacc > tgr
  let pvSum = 0; let lastFCF = dcf.fcf
  const projRows: { yr: number; fcf: number; pv: number }[] = []
  for (let y = 1; y <= 5; y++) {
    lastFCF = y === 1 ? lastFCF * (1 + g) : lastFCF * (1 + g)
    const pv = lastFCF / Math.pow(1 + wacc, y)
    pvSum += pv
    projRows.push({ yr: y, fcf: lastFCF, pv })
  }
  const tvPV = valid ? ((lastFCF * (1 + tgr)) / (wacc - tgr)) / Math.pow(1 + wacc, 5) : 0
  const ev = pvSum + tvPV
  const equityVal = ev - bs.longTermDebt + bs.cash
  const impliedPrice = co.sharesOutstanding > 0 ? equityVal / co.sharesOutstanding : 0

  return (
    <div>
      <div style={{ display: 'flex', gap: 0, borderBottom: '2px solid #E8D5B7', marginBottom: '16px' }}>
        {(['health', 'valuation'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{ padding: '10px 20px', fontFamily: 'Playfair Display, Georgia, serif', fontSize: '0.85rem', fontWeight: 600, color: tab === t ? '#4A0A12' : '#8B6F5E', background: 'none', border: 'none', borderBottom: tab === t ? '3px solid #DAA520' : '3px solid transparent', cursor: 'pointer', marginBottom: '-2px' }}>
            {t === 'health' ? 'Financial Health' : 'Valuation'}
          </button>
        ))}
      </div>

      {tab === 'health' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          {ratioCard('Profitability', [
            ['Gross Margin', ((is.grossProfit) / rev) * 100, 30],
            ['Operating Margin', (is.operatingIncome / rev) * 100, 15],
            ['Net Margin', (is.netIncome / rev) * 100, 10],
            ['ROE', (is.netIncome / equity) * 100, 15],
            ['ROA', (is.netIncome / assets) * 100, 5],
          ])}
          {ratioCard('Leverage', [
            ['Debt / Equity', bs.totalLiabilities / equity, 1.5, true],
            ['Debt / Assets', bs.totalLiabilities / assets, 0.5, true],
            ['LT Debt / Equity', bs.longTermDebt / equity, 1.0, true],
            ['Interest Coverage', is.interestExpense > 0 ? is.operatingIncome / is.interestExpense : null, 3],
          ])}
          {ratioCard('Liquidity (est.)', [
            ['Current Ratio', currentAssets / currentLiab, 1.5],
            ['Quick Ratio', (currentAssets - bs.inventory) / currentLiab, 1.0],
            ['Cash Ratio', bs.cash / currentLiab, 0.5],
          ])}
          {ratioCard('Efficiency', [
            ['Asset Turnover', rev / assets, 0.5],
            ['Equity Turnover', rev / equity, 1.0],
            ['FCF Yield', co.stockPrice && co.sharesOutstanding ? (cf.freeCashFlow / (co.stockPrice * co.sharesOutstanding)) * 100 : null, 5],
          ])}
        </div>
      )}

      {tab === 'valuation' && (
        <div className="ma-section">
          <h4>Discounted Cash Flow Model</h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '10px', margin: '12px 0' }}>
            <div>
              <label style={{ fontSize: '0.72rem', color: '#8B6F5E' }}>Base FCF ($M)</label>
              <input type="number" value={dcf.fcf} onChange={e => setDcf(d => ({ ...d, fcf: parseFloat(e.target.value) || 0 }))} style={{ width: '100%', padding: '4px 8px', border: '1px solid #E8D5B7', borderRadius: '4px', fontFamily: 'IBM Plex Mono, monospace' }} />
            </div>
            {[{ key: 'growth' as const, label: 'Growth Rate (%)', min: 0, max: 30 }, { key: 'wacc' as const, label: 'WACC (%)', min: 5, max: 20 }, { key: 'tgr' as const, label: 'Terminal Growth (%)', min: 0, max: 5, step: 0.25 }].map(sl => (
              <div key={sl.key}>
                <label style={{ fontSize: '0.72rem', color: '#8B6F5E' }}>{sl.label}</label>
                <input type="range" min={sl.min} max={sl.max} step={sl.step ?? 0.5} value={dcf[sl.key]} onChange={e => setDcf(d => ({ ...d, [sl.key]: parseFloat(e.target.value) }))} style={{ width: '100%' }} />
                <div style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: '0.8rem', color: '#4A0A12', textAlign: 'center' }}>{dcf[sl.key]}%</div>
              </div>
            ))}
          </div>
          {!valid && <p style={{ color: '#C0392B' }}>WACC must exceed terminal growth rate.</p>}
          {valid && (
            <>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', fontFamily: 'IBM Plex Mono, monospace', marginTop: '8px' }}>
                <thead><tr>
                  {['Year', 'Projected FCF', 'PV Factor', 'Present Value'].map(h => <th key={h} style={{ padding: '6px', borderBottom: '2px solid #E8D5B7', textAlign: h === 'Year' ? 'left' : 'right', color: '#4A0A12' }}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {projRows.map(r => (
                    <tr key={r.yr}>
                      <td style={{ padding: '4px 6px', borderBottom: '1px solid #f0e8d8' }}>{r.yr}</td>
                      <td style={{ padding: '4px 6px', borderBottom: '1px solid #f0e8d8', textAlign: 'right' }}>${fmtM(r.fcf, 0)}M</td>
                      <td style={{ padding: '4px 6px', borderBottom: '1px solid #f0e8d8', textAlign: 'right' }}>{(1 / Math.pow(1 + wacc, r.yr)).toFixed(3)}</td>
                      <td style={{ padding: '4px 6px', borderBottom: '1px solid #f0e8d8', textAlign: 'right' }}>${fmtM(r.pv, 0)}M</td>
                    </tr>
                  ))}
                  <tr style={{ fontWeight: 700, borderTop: '2px solid #E8D5B7' }}>
                    <td style={{ padding: '6px' }} colSpan={3}>Terminal Value (PV)</td>
                    <td style={{ padding: '6px', textAlign: 'right' }}>${fmtM(tvPV, 0)}M</td>
                  </tr>
                </tbody>
              </table>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginTop: '16px' }}>
                {[['PV of Cash Flows', `$${fmtM(pvSum, 0)}M`, '#4A0A12'], ['Enterprise Value', `$${fmtM(ev, 0)}M`, '#4A0A12'], ['Implied Share Price', impliedPrice > 0 ? `$${impliedPrice.toFixed(2)}` : '—', '#2D6A4F']].map(([label, val, color]) => (
                  <div key={label as string} className="ma-section" style={{ textAlign: 'center', padding: '12px' }}>
                    <div style={{ fontSize: '0.72rem', color: '#8B6F5E', textTransform: 'uppercase' }}>{label}</div>
                    <div style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: '1.1rem', fontWeight: 700, color: color as string }}>{val}</div>
                    {co.stockPrice > 0 && label === 'Implied Share Price' && impliedPrice > 0 && (
                      <div style={{ fontSize: '0.75rem', color: impliedPrice >= co.stockPrice ? '#2D6A4F' : '#C0392B', marginTop: '4px' }}>
                        {impliedPrice >= co.stockPrice ? '↑' : '↓'} vs ${co.stockPrice} market price
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Strategize Step
// ---------------------------------------------------------------------------

function StrategizeStep({ co }: { co: SubjectCompany }) {
  const [dealType, setDealType] = useState('')
  const [thesis, setThesis] = useState('')
  const [synergies, setSynergies] = useState<Synergy[]>([])

  const risks = [
    { label: 'Integration Complexity', benchmark: 'Medium' },
    { label: 'Cultural Alignment', benchmark: 'Medium' },
    { label: 'Regulatory Hurdles', benchmark: 'Low' },
    { label: 'Market Timing', benchmark: 'Medium' },
    { label: 'Execution Risk', benchmark: 'Medium' },
  ]

  function addSynergy() {
    setSynergies(s => [...s, { description: '', amount: 0, category: 'cost', confidence: 'medium', timeline: 1 }])
  }

  function updateSynergy(i: number, patch: Partial<Synergy>) {
    setSynergies(s => s.map((syn, idx) => idx === i ? { ...syn, ...patch } : syn))
  }

  function removeSynergy(i: number) {
    setSynergies(s => s.filter((_, idx) => idx !== i))
  }

  const costTotal = synergies.filter(s => s.category === 'cost').reduce((a, s) => a + s.amount, 0)
  const revTotal = synergies.filter(s => s.category === 'revenue').reduce((a, s) => a + s.amount, 0)

  return (
    <div>
      <div className="ma-section" style={{ marginBottom: '16px' }}>
        <h4>Strategic Rationale</h4>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '12px', marginTop: '8px' }}>
          <div>
            <label style={{ fontSize: '0.72rem', color: '#8B6F5E' }}>Deal Type</label>
            <select value={dealType} onChange={e => setDealType(e.target.value)} style={{ width: '100%', padding: '6px 8px', border: '1px solid #E8D5B7', borderRadius: '4px' }}>
              <option value="">Select...</option>
              {['Horizontal', 'Vertical', 'Conglomerate', 'Market Extension', 'Product Extension'].map(t => <option key={t} value={t.toLowerCase()}>{t}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: '0.72rem', color: '#8B6F5E' }}>Investment Thesis</label>
            <textarea value={thesis} onChange={e => setThesis(e.target.value)} rows={3} style={{ width: '100%', padding: '6px 8px', border: '1px solid #E8D5B7', borderRadius: '4px', fontFamily: 'inherit', fontSize: '0.85rem', resize: 'vertical' }} placeholder={`Why acquire ${co.name}?`} />
          </div>
        </div>
      </div>

      <div className="ma-section" style={{ marginBottom: '16px' }}>
        <h4>Synergy Estimation</h4>
        {synergies.length === 0 && <p style={{ color: '#8B6F5E', fontSize: '0.82rem' }}>No synergies added yet.</p>}
        {synergies.length > 0 && (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead><tr>
              {['Description', 'Amount ($M)', 'Type', 'Confidence', 'Year', ''].map(h => <th key={h} style={{ textAlign: 'left', padding: '4px', borderBottom: '1px solid #E8D5B7' }}>{h}</th>)}
            </tr></thead>
            <tbody>
              {synergies.map((syn, i) => (
                <tr key={i}>
                  <td style={{ padding: '4px' }}><input type="text" value={syn.description} onChange={e => updateSynergy(i, { description: e.target.value })} style={{ width: '100%', padding: '2px 4px', border: '1px solid #E8D5B7', borderRadius: '3px' }} /></td>
                  <td style={{ padding: '4px' }}><input type="number" value={syn.amount} onChange={e => updateSynergy(i, { amount: parseFloat(e.target.value) || 0 })} style={{ width: '80px', padding: '2px 4px', border: '1px solid #E8D5B7', borderRadius: '3px', fontFamily: 'IBM Plex Mono, monospace' }} /></td>
                  <td style={{ padding: '4px' }}><select value={syn.category} onChange={e => updateSynergy(i, { category: e.target.value as 'cost' | 'revenue' })} style={{ padding: '2px', border: '1px solid #E8D5B7', borderRadius: '3px' }}><option value="cost">Cost</option><option value="revenue">Revenue</option></select></td>
                  <td style={{ padding: '4px' }}><select value={syn.confidence} onChange={e => updateSynergy(i, { confidence: e.target.value as Synergy['confidence'] })} style={{ padding: '2px', border: '1px solid #E8D5B7', borderRadius: '3px' }}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></td>
                  <td style={{ padding: '4px' }}><select value={syn.timeline} onChange={e => updateSynergy(i, { timeline: parseInt(e.target.value) as 1 | 2 | 3 })} style={{ padding: '2px', border: '1px solid #E8D5B7', borderRadius: '3px' }}><option value={1}>Yr 1</option><option value={2}>Yr 2</option><option value={3}>Yr 3</option></select></td>
                  <td style={{ padding: '4px' }}><button onClick={() => removeSynergy(i)} style={{ background: 'none', border: 'none', color: '#C0392B', cursor: 'pointer' }}>✕</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <button onClick={addSynergy} style={{ marginTop: '8px', padding: '6px 16px', background: 'none', border: '1px solid #DAA520', color: '#4A0A12', borderRadius: '6px', cursor: 'pointer', fontSize: '0.82rem' }}>+ Add Synergy</button>
        {synergies.length > 0 && (
          <div style={{ marginTop: '12px', display: 'flex', gap: '16px', fontSize: '0.82rem', fontFamily: 'IBM Plex Mono, monospace' }}>
            <span>Cost synergies: <strong>${fmtM(costTotal, 0)}M</strong></span>
            <span>Revenue synergies: <strong>${fmtM(revTotal, 0)}M</strong></span>
            <span style={{ fontWeight: 700 }}>Total: ${fmtM(costTotal + revTotal, 0)}M/yr</span>
          </div>
        )}
      </div>

      <div className="ma-section">
        <h4>Risk Assessment</h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '12px' }}>
          {risks.map(r => (
            <div key={r.label}>
              <label style={{ fontSize: '0.75rem', color: '#8B6F5E' }}>{r.label}</label>
              <select style={{ width: '100%', padding: '4px 8px', border: '1px solid #E8D5B7', borderRadius: '4px', marginTop: '4px' }}>
                <option value="low">Low</option>
                <option value="medium" selected={r.benchmark === 'Medium'}>Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Structure Step
// ---------------------------------------------------------------------------

function StructureStep({ co }: { co: SubjectCompany; totalSynergies?: number }) {
  const otherCompanies = SAMPLE_COMPANIES.filter(c => c.name !== co.name)
  const [acquirerName, setAcquirerName] = useState('')
  const [deal, setDeal] = useState({ premium: 30, cash: 25, stock: 50, debt: 25, rate: 5.5, tax: 21, synergies: 0 })
  const updateDeal = (k: keyof typeof deal, v: number) => setDeal(d => ({ ...d, [k]: v }))

  const acquirerCo = SAMPLE_COMPANIES.find(c => c.name === acquirerName)
  const acq = acquirerCo ? fromCompanyBalances(acquirerCo) : null

  const result = acq ? (() => {
    const offerPrice = co.stockPrice * (1 + deal.premium / 100)
    const purchasePrice = offerPrice * co.sharesOutstanding
    const goodwill = Math.max(0, purchasePrice - co.financials.balanceSheet.totalEquity)
    const stockPaid = purchasePrice * deal.stock / 100
    const debtFinanced = purchasePrice * deal.debt / 100
    const interestCost = debtFinanced * deal.rate / 100 * (1 - deal.tax / 100)
    const newShares = acq.stockPrice > 0 ? stockPaid / acq.stockPrice : 0
    const combinedNI = acq.financials.incomeStatement.netIncome + co.financials.incomeStatement.netIncome + deal.synergies - interestCost
    const combinedShares = acq.sharesOutstanding + newShares
    const acqEPS = acq.sharesOutstanding > 0 ? acq.financials.incomeStatement.netIncome / acq.sharesOutstanding : 0
    const combinedEPS = combinedShares > 0 ? combinedNI / combinedShares : 0
    const accretion = acqEPS > 0 ? ((combinedEPS - acqEPS) / acqEPS) * 100 : 0
    return { offerPrice, purchasePrice, goodwill, newShares, combinedNI, combinedShares, acqEPS, combinedEPS, accretionPct: accretion, isAccretive: accretion >= 0 }
  })() : null

  const sliderProps = (key: keyof typeof deal, min: number, max: number, step = 1, suffix = '%') => ({
    min, max, step, value: deal[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => updateDeal(key, parseFloat(e.target.value)),
    valueLabel: `${deal[key]}${suffix}`,
  })

  return (
    <div>
      <div className="ma-section" style={{ marginBottom: '16px' }}>
        <h4>Select Acquirer</h4>
        <select value={acquirerName} onChange={e => setAcquirerName(e.target.value)} style={{ width: '100%', maxWidth: '360px', padding: '6px 8px', border: '1px solid #E8D5B7', borderRadius: '4px' }}>
          <option value="">Select a company...</option>
          {otherCompanies.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
        </select>
        {acq && (
          <div style={{ marginTop: '8px', fontSize: '0.82rem', fontFamily: 'IBM Plex Mono, monospace', color: '#3D2B1F' }}>
            Price: ${acq.stockPrice} &nbsp;|&nbsp; NI: ${fmtM(acq.financials.incomeStatement.netIncome, 0)}M &nbsp;|&nbsp; Shares: {fmtM(acq.sharesOutstanding, 0)}M
          </div>
        )}
      </div>

      <div className="ma-section" style={{ marginBottom: '16px' }}>
        <h4>Deal Terms</h4>
        <div className="ma-score-grid">
          {[
            { key: 'premium' as const, label: 'Premium (%)', ...sliderProps('premium', 0, 100) },
            { key: 'cash' as const, label: 'Cash (%)', ...sliderProps('cash', 0, 100) },
            { key: 'stock' as const, label: 'Stock (%)', ...sliderProps('stock', 0, 100) },
            { key: 'debt' as const, label: 'Debt (%)', ...sliderProps('debt', 0, 100) },
            { key: 'rate' as const, label: 'Debt Interest Rate (%)', ...sliderProps('rate', 0, 15, 0.1) },
            { key: 'tax' as const, label: 'Tax Rate (%)', ...sliderProps('tax', 10, 40) },
          ].map(sl => (
            <div key={sl.key} className="ma-score-item">
              <label>{sl.label}</label>
              <input type="range" min={sl.min} max={sl.max} step={sl.step} value={sl.value} onChange={sl.onChange} style={{ width: '100%' }} />
              <div className="score-val">{sl.valueLabel}</div>
            </div>
          ))}
          <div className="ma-score-item">
            <label>Synergies ($M)</label>
            <input type="number" value={deal.synergies} onChange={e => updateDeal('synergies', parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px 8px', border: '1px solid #E8D5B7', borderRadius: '4px', fontFamily: 'IBM Plex Mono, monospace' }} />
          </div>
        </div>
      </div>

      {result && acq && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            {[
              { title: 'Acquirer Standalone', main: `$${result.acqEPS.toFixed(2)}`, sub: 'EPS', detail: `Net Income: $${fmtM(acq.financials.incomeStatement.netIncome, 0)}M\nShares: ${fmtM(acq.sharesOutstanding, 0)}M`, color: '#4A0A12' },
              { title: 'Combined Earnings', main: `$${fmtM(result.combinedNI, 0)}M`, sub: 'Combined Net Income', detail: `Target NI: $${fmtM(co.financials.incomeStatement.netIncome, 0)}M\nSynergies: $${fmtM(deal.synergies, 0)}M`, color: '#4A0A12' },
              { title: 'Financing Impact', main: `$${result.combinedEPS.toFixed(2)}`, sub: 'Pro Forma EPS', detail: `${result.isAccretive ? '✓ Accretive' : '✗ Dilutive'} (${result.accretionPct >= 0 ? '+' : ''}${result.accretionPct.toFixed(1)}%)\nNew Shares: ${fmtM(result.newShares, 0)}M`, color: result.isAccretive ? '#2D6A4F' : '#C0392B' },
            ].map(card => (
              <div key={card.title} className="ma-section" style={{ textAlign: 'center', padding: '16px' }}>
                <h4 style={{ color: '#4A0A12' }}>{card.title}</h4>
                <div style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: '1.3rem', fontWeight: 700, color: card.color, margin: '8px 0' }}>{card.main}</div>
                <div style={{ fontSize: '0.75rem', color: '#8B6F5E' }}>{card.sub}</div>
                <div style={{ marginTop: '8px', fontSize: '0.82rem', color: '#3D2B1F', whiteSpace: 'pre-line' }}>{card.detail}</div>
              </div>
            ))}
          </div>
          <div className="ma-section">
            <h4>Deal Summary</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
              {[
                { label: 'Offer Price', val: `$${result.offerPrice.toFixed(2)}` },
                { label: 'Purchase Price', val: `$${fmtM(result.purchasePrice, 0)}M` },
                { label: 'Goodwill Created', val: `$${fmtM(result.goodwill, 0)}M` },
                { label: 'Accretion / Dilution', val: `${result.accretionPct >= 0 ? '+' : ''}${result.accretionPct.toFixed(1)}%`, color: result.isAccretive ? '#2D6A4F' : '#C0392B' },
              ].map(m => (
                <div key={m.label} style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '0.72rem', color: '#8B6F5E', textTransform: 'uppercase' }}>{m.label}</div>
                  <div style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: '1rem', fontWeight: 700, color: (m as { color?: string }).color ?? '#4A0A12' }}>{m.val}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {!acq && <div className="ma-section" style={{ textAlign: 'center', color: '#8B6F5E', padding: '24px' }}>Select an acquirer to compute deal economics.</div>}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main MASimulatorPage
// ---------------------------------------------------------------------------

const STEPS: { id: WorkflowStep; label: string }[] = [
  { id: 'import', label: 'Import' },
  { id: 'analyze', label: 'Analyze' },
  { id: 'strategize', label: 'Strategize' },
  { id: 'structure', label: 'Structure Deal' },
]

export function MASimulatorPage() {
  const [step, setStep] = useState<WorkflowStep>('import')
  const [subject, setSubject] = useState<SubjectCompany | null>(null)

  const enabledSteps: Set<WorkflowStep> = new Set(['import'])
  if (subject) { enabledSteps.add('analyze'); enabledSteps.add('strategize'); enabledSteps.add('structure') }

  const stepIdx = STEPS.findIndex(s => s.id === step)

  function handleLoad(co: SubjectCompany) {
    setSubject(co)
    setStep('analyze')
  }

  return (
    <div id="tab-ma-simulator" className="tab-content active">
      {/* Workflow bar */}
      <div className="ma-workflow-bar" id="ma-workflow-bar">
        {STEPS.map((s, i) => (
          <span key={s.id} style={{ display: 'contents' }}>
            <button
              className={`ma-workflow-step${step === s.id ? ' active' : ''}${!enabledSteps.has(s.id) ? ' disabled' : ''}${stepIdx > i && enabledSteps.has(s.id) ? ' completed' : ''}`}
              onClick={() => enabledSteps.has(s.id) && setStep(s.id)}
            >
              <span className="step-num">{stepIdx > i && enabledSteps.has(s.id) ? '✓' : i + 1}</span> {s.label}
            </button>
            {i < STEPS.length - 1 && <div className={`ma-workflow-connector${stepIdx > i ? ' completed' : ''}`} />}
          </span>
        ))}
      </div>

      {/* Subject header */}
      {subject && (
        <div className="ma-subject-header" id="ma-subject-header">
          {subject.name} {subject.industry && <span className="industry-tag">{subject.industry}</span>}
        </div>
      )}

      {/* Step content */}
      <div id="ma-step-content" style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
        {step === 'import' && <ImportStep onLoad={handleLoad} />}
        {step === 'analyze' && subject && <AnalyzeStep co={subject} />}
        {step === 'strategize' && subject && <StrategizeStep co={subject} />}
        {step === 'structure' && subject && <StructureStep co={subject} />}

        {/* Navigation buttons */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '24px', gap: '12px' }}>
          {stepIdx > 0 && (
            <button onClick={() => setStep(STEPS[stepIdx - 1]!.id)} style={{ padding: '8px 24px', background: 'none', border: '1px solid #4A0A12', color: '#4A0A12', borderRadius: '8px', fontFamily: 'Playfair Display, Georgia, serif', cursor: 'pointer' }}>
              ← Back
            </button>
          )}
          {stepIdx < STEPS.length - 1 && subject && (
            <button onClick={() => setStep(STEPS[stepIdx + 1]!.id)} style={{ padding: '8px 24px', background: '#4A0A12', color: '#F5F0E8', border: 'none', borderRadius: '8px', fontFamily: 'Playfair Display, Georgia, serif', cursor: 'pointer' }}>
              Continue →
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

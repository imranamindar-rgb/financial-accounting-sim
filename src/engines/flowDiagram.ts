import type {
  AccountDef,
  BalanceSheetData,
  CashFlowData,
  EquityStatementData,
  IncomeStatementData,
} from '@/types'

export interface DiagramStatements {
  balanceSheet: BalanceSheetData
  incomeStatement: IncomeStatementData
  cashFlowStatement: CashFlowData
  equityStatement: EquityStatementData
}

interface ManifestItem {
  account: string
  before: number
  after: number
  delta: number
}

interface ArrowMeta {
  id: string
  fromBox: string
  toBox: string
  label: string
  tooltip: string
  detail: string
  valueKey: string
  color: string
  badgeT?: number
}

interface BoxColors {
  border: string
  gradient: string
  text: string
}

interface Point { x: number; y: number }

interface CurvePoints { p0: Point; cp1: Point; cp2: Point; p3: Point }

interface BoxRect { x: number; y: number; w: number; h: number; cx: number; cy: number }

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const BOX_COLORS: Record<string, BoxColors> = {
  bs: { border: '#8B0000', gradient: 'linear-gradient(135deg, #FFF8F6, #FAF0EC)', text: '#6B0F1A' },
  is: { border: '#2D6A4F', gradient: 'linear-gradient(135deg, #F4FAF7, #E8F5EE)', text: '#1B4332' },
  cf: { border: '#DAA520', gradient: 'linear-gradient(135deg, #FFFDF4, #FAF4E0)', text: '#B8860B' },
  eq: { border: '#6B0F1A', gradient: 'linear-gradient(135deg, #FAF0F2, #F5E6E9)', text: '#4A0A12' },
}

const ARROW_META: ArrowMeta[] = [
  {
    id: 'income-to-bs', fromBox: 'is', toBox: 'bs',
    label: 'Net Income → Retained Earnings',
    tooltip: 'Net Income from the Income Statement flows into Retained Earnings on the Balance Sheet, representing accumulated profits.',
    detail: 'At the end of the period, closing entries transfer the net result of all revenue and expense accounts into Retained Earnings. A positive Net Income increases equity; a net loss decreases it.',
    valueKey: 'netIncome', color: '#2D6A4F',
  },
  {
    id: 'income-to-cf', fromBox: 'is', toBox: 'cf',
    label: 'Net Income (starting point)',
    tooltip: 'The Cash Flow Statement (indirect method) starts with Net Income and adjusts for non-cash items.',
    detail: 'Under the indirect method, operating cash flow begins with Net Income and then adds back non-cash expenses (like depreciation) and adjusts for changes in working capital accounts to arrive at cash generated from operations.',
    valueKey: 'netIncome', color: '#2D6A4F',
  },
  {
    id: 'bs-to-cf', fromBox: 'bs', toBox: 'cf',
    label: 'Working Capital Changes',
    tooltip: 'Changes in working capital accounts (AR, AP, Inventory) on the Balance Sheet affect Operating Cash Flow.',
    detail: 'When current asset accounts like Accounts Receivable or Inventory increase, cash is consumed; when current liabilities like Accounts Payable increase, cash is preserved. These changes are adjustments in the Operating section of the Cash Flow Statement.',
    valueKey: 'wcDelta', color: '#8B0000',
  },
  {
    id: 'cf-to-bs', fromBox: 'cf', toBox: 'bs',
    label: 'Ending Cash',
    tooltip: 'The ending cash balance from the Cash Flow Statement matches Cash on the Balance Sheet.',
    detail: 'The net change in cash from operating, investing, and financing activities, added to the beginning cash balance, equals the Cash balance reported on the Balance Sheet. This is the primary reconciliation check.',
    valueKey: 'netChange', color: '#DAA520',
  },
  {
    id: 'is-to-eq', fromBox: 'is', toBox: 'eq',
    label: 'Net Income → Equity',
    tooltip: 'Net Income flows into Retained Earnings in the Statement of Equity.',
    detail: 'The net profit or loss from the Income Statement is a key component of changes in equity. Positive net income increases Retained Earnings; a net loss decreases it.',
    valueKey: 'netIncome', color: '#2D6A4F',
  },
  {
    id: 'eq-to-bs', fromBox: 'eq', toBox: 'bs',
    label: 'Total Equity',
    tooltip: 'Total Equity from the Equity Statement flows to the Balance Sheet equity section.',
    detail: "The ending total equity from the Statement of Stockholders' Equity equals the equity section total on the Balance Sheet, ensuring all equity components reconcile.",
    valueKey: 'totalEquity', color: '#6B0F1A',
  },
  {
    id: 'cf-to-eq', fromBox: 'cf', toBox: 'eq',
    label: 'Dividends Paid',
    tooltip: 'Dividends paid (from financing activities) reduce Retained Earnings in the Equity Statement.',
    detail: 'The financing section of the Cash Flow Statement shows cash dividends paid. This same amount appears as a reduction in Retained Earnings on the Statement of Stockholders\' Equity.',
    valueKey: 'dividends', color: '#DAA520',
  },
]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fmt(amount: number): string {
  const rounded = Math.round(amount)
  if (rounded < 0) return '(' + Math.abs(rounded).toLocaleString('en-US') + ')'
  return rounded.toLocaleString('en-US')
}

// ---------------------------------------------------------------------------
// FlowDiagram class
// ---------------------------------------------------------------------------

export class FlowDiagram {
  private container: HTMLElement
  private defs: AccountDef[]
  private _statements: DiagramStatements | null = null
  private _tooltip: HTMLElement | null = null
  private _activeArrow: string | null = null
  private _hoveredArrow: string | null = null
  private _animatingArrows = new Set<string>()
  private _tooltipMoveHandler: ((e: MouseEvent) => void) | null = null
  private _resizeObserver: ResizeObserver | null = null
  private _lastManifest: ManifestItem[] | null = null
  private _simSpeed = 1500
  private _isPlaying = false
  private _simAbort: AbortController | null = null
  private _arrowValues: Record<string, number> = {}

  constructor(container: HTMLElement, defs: AccountDef[]) {
    this.container = container
    this.defs = defs
  }

  // -----------------------------------------------------------------------
  // Public API
  // -----------------------------------------------------------------------

  render(statements: DiagramStatements) {
    this._statements = statements
    this._animatingArrows = new Set()
    this._build()
  }

  update(statements: DiagramStatements) {
    this._statements = statements
    this._animatingArrows = new Set()
    this._lastManifest = null
    this._updateValues()
    this._renderSubDetails()
  }

  animateChange(statements: DiagramStatements, manifest: ManifestItem[], autoPlay = true) {
    this._statements = statements
    this._updateValues()
    this._lastManifest = manifest
    this._renderSubDetails()
    const playBtn = this.container.querySelector<HTMLButtonElement>('#sim-play')
    const replayBtn = this.container.querySelector<HTMLButtonElement>('#sim-replay')
    if (playBtn) playBtn.disabled = false
    if (replayBtn) replayBtn.disabled = false
    if (autoPlay) this._replay()
  }

  resize() {
    if (this._statements) this._repositionArrows()
  }

  destroy() {
    this._stopSim()
    if (this._resizeObserver) this._resizeObserver.disconnect()
    if (this._tooltipMoveHandler) this.container.removeEventListener('mousemove', this._tooltipMoveHandler)
  }

  // -----------------------------------------------------------------------
  // Static computation
  // -----------------------------------------------------------------------

  static _computeBoxData(statements: DiagramStatements) {
    const { balanceSheet: bs, incomeStatement: is, cashFlowStatement: cf, equityStatement: eq } = statements
    return [
      {
        id: 'is', title: 'Income Statement', colorClass: 'is',
        lines: [
          { label: 'Revenue', value: is.totalRevenue },
          { label: 'Expenses', value: is.cogs + is.totalOperatingExpenses + is.otherExpenses + is.taxExpense },
          { label: 'Net Income', value: is.netIncome },
        ],
      },
      {
        id: 'bs', title: 'Balance Sheet', colorClass: 'bs',
        lines: [
          { label: 'Total Assets', value: bs.totalAssets },
          { label: 'Total Liabilities', value: bs.totalLiabilities },
          { label: 'Total Equity', value: bs.totalEquity },
        ],
      },
      {
        id: 'eq', title: 'Equity Statement', colorClass: 'eq',
        lines: eq ? [
          { label: 'Beginning', value: eq.totalBeginning },
          { label: 'Net Income', value: eq.netIncome },
          { label: 'Ending', value: eq.totalEnding },
        ] : [
          { label: 'Total Equity', value: bs.totalEquity },
        ],
      },
      {
        id: 'cf', title: 'Cash Flow', colorClass: 'cf',
        lines: [
          { label: 'Operating', value: cf.operatingTotal },
          { label: 'Investing', value: cf.investingTotal },
          { label: 'Financing', value: cf.financingTotal },
          { label: 'Net Change', value: cf.netChange },
        ],
      },
    ]
  }

  static _identifyAffectedArrows(manifest: ManifestItem[]): Set<string> {
    const affected = new Set<string>()
    if (!manifest || manifest.length === 0) return affected

    const revenueExpenseNames = new Set([
      'Sales Revenue', 'Service Revenue', 'Interest Income', 'Gain on Sale of Assets', 'Dividend Income',
      'Cost of Goods Sold', 'Salaries Expense', 'Rent Expense', 'Utilities Expense', 'Supplies Expense',
      'Insurance Expense', 'Depreciation Expense', 'Amortisation Expense', 'Bad Debt Expense',
      'Warranty Expense', 'Interest Expense', 'Loss on Sale of Assets', 'Tax Expense',
    ])
    const workingCapitalNames = new Set([
      'Accounts Receivable', 'Allowance for Doubtful Accounts', 'Notes Receivable', 'Inventory',
      'Prepaid Expenses', 'Supplies', 'Accounts Payable', 'Salaries Payable', 'Interest Payable',
      'Tax Payable', 'Unearned Revenue', 'GST Payable',
    ])
    const equityNames = new Set([
      'Common Stock', 'Share Premium', 'Retained Earnings', 'Treasury Stock', 'Dividends Declared',
    ])

    for (const change of manifest) {
      const name = change.account
      if (revenueExpenseNames.has(name)) {
        affected.add('income-to-bs'); affected.add('income-to-cf'); affected.add('is-to-eq')
      }
      if (workingCapitalNames.has(name)) affected.add('bs-to-cf')
      if (name === 'Cash') affected.add('cf-to-bs')
      if (equityNames.has(name)) { affected.add('eq-to-bs'); affected.add('is-to-eq') }
      if (name === 'Retained Earnings') affected.add('income-to-bs')
      if (name === 'Dividends Declared') affected.add('cf-to-eq')
    }

    if (affected.size === 0) {
      for (const arrow of ARROW_META) affected.add(arrow.id)
    }
    return affected
  }

  // -----------------------------------------------------------------------
  // DOM building
  // -----------------------------------------------------------------------

  private _build() {
    this.container.innerHTML = ''
    const boxes = FlowDiagram._computeBoxData(this._statements!)

    // Header
    const header = document.createElement('div')
    header.className = 'flow-diagram-header'

    const heading = document.createElement('div')
    heading.className = 'flow-diagram-title'
    heading.textContent = 'How Statements Connect'
    header.appendChild(heading)

    const controls = document.createElement('div')
    controls.className = 'sim-controls'

    const playBtn = document.createElement('button')
    playBtn.className = 'sim-btn'; playBtn.id = 'sim-play'; playBtn.disabled = true
    playBtn.innerHTML = '&#9654; Play'
    playBtn.addEventListener('click', () => this._togglePlay())
    controls.appendChild(playBtn)

    const replayBtn = document.createElement('button')
    replayBtn.className = 'sim-btn'; replayBtn.id = 'sim-replay'; replayBtn.disabled = true
    replayBtn.innerHTML = '&#8635; Replay'
    replayBtn.addEventListener('click', () => this._replay())
    controls.appendChild(replayBtn)

    const speedGroup = document.createElement('div')
    speedGroup.className = 'sim-speed'
    const speeds = [{ label: 'Slow', value: 3000 }, { label: '1x', value: 1500 }, { label: 'Fast', value: 700 }]
    speeds.forEach((s, i) => {
      const btn = document.createElement('button')
      btn.className = 'sim-speed-opt' + (i === 1 ? ' active' : '')
      btn.textContent = s.label
      btn.dataset['speed'] = String(s.value)
      btn.addEventListener('click', () => {
        speedGroup.querySelectorAll('.sim-speed-opt').forEach(b => b.classList.remove('active'))
        btn.classList.add('active')
        this._simSpeed = s.value
      })
      speedGroup.appendChild(btn)
    })
    controls.appendChild(speedGroup)

    const status = document.createElement('span')
    status.className = 'sim-status'; status.id = 'sim-status'
    controls.appendChild(status)

    header.appendChild(controls)
    this.container.appendChild(header)

    // Wrapper + boxes
    const wrapper = document.createElement('div')
    wrapper.className = 'flow-diagram'
    const boxRow = document.createElement('div')
    boxRow.className = 'flow-boxes'

    for (const box of boxes) {
      const colors = BOX_COLORS[box.colorClass]!
      const el = document.createElement('div')
      el.className = `flow-box flow-box-${box.colorClass}`
      el.id = `flow-box-${box.id}`
      el.style.borderTopColor = colors.border
      el.style.background = colors.gradient

      const title = document.createElement('div')
      title.className = 'flow-box-title'; title.style.color = colors.text; title.textContent = box.title
      el.appendChild(title)

      const sep = document.createElement('div')
      sep.className = 'flow-box-sep'
      el.appendChild(sep)

      for (const line of box.lines) {
        const row = document.createElement('div')
        row.className = 'flow-box-row'
        const label = document.createElement('span')
        label.className = 'flow-box-label'; label.textContent = line.label
        const val = document.createElement('span')
        val.className = 'flow-box-value'
        val.dataset['boxId'] = box.id; val.dataset['lineLabel'] = line.label
        val.textContent = fmt(line.value)
        row.appendChild(label); row.appendChild(val)
        el.appendChild(row)
      }

      const details = document.createElement('div')
      details.className = 'flow-box-details'; details.dataset['boxId'] = box.id
      el.appendChild(details)
      boxRow.appendChild(el)
    }

    wrapper.appendChild(boxRow)

    // SVG arrows
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.classList.add('flow-arrows')
    svg.setAttribute('preserveAspectRatio', 'none')

    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs')

    for (const meta of ARROW_META) {
      const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker')
      marker.setAttribute('id', `flow-arrowhead-${meta.id}`)
      marker.setAttribute('markerWidth', '10'); marker.setAttribute('markerHeight', '8')
      marker.setAttribute('refX', '9'); marker.setAttribute('refY', '4')
      marker.setAttribute('orient', 'auto')
      const markerPath = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      markerPath.setAttribute('d', 'M0,0 L10,4 L0,8 L2,4 Z')
      markerPath.setAttribute('fill', meta.color)
      marker.appendChild(markerPath)
      defs.appendChild(marker)
    }

    const filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter')
    filter.setAttribute('id', 'flow-glow')
    filter.setAttribute('x', '-20%'); filter.setAttribute('y', '-20%')
    filter.setAttribute('width', '140%'); filter.setAttribute('height', '140%')
    const blur = document.createElementNS('http://www.w3.org/2000/svg', 'feGaussianBlur')
    blur.setAttribute('stdDeviation', '3'); blur.setAttribute('result', 'glow')
    filter.appendChild(blur)
    const merge = document.createElementNS('http://www.w3.org/2000/svg', 'feMerge')
    const mergeGlow = document.createElementNS('http://www.w3.org/2000/svg', 'feMergeNode')
    mergeGlow.setAttribute('in', 'glow'); merge.appendChild(mergeGlow)
    const mergeOrig = document.createElementNS('http://www.w3.org/2000/svg', 'feMergeNode')
    mergeOrig.setAttribute('in', 'SourceGraphic'); merge.appendChild(mergeOrig)
    filter.appendChild(merge)
    defs.appendChild(filter)
    svg.appendChild(defs)

    ARROW_META.forEach((meta, idx) => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g')
      g.classList.add('flow-arrow-group'); g.dataset['arrowId'] = meta.id

      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      path.classList.add('flow-arrow-path')
      path.setAttribute('fill', 'none'); path.setAttribute('stroke', meta.color)
      path.setAttribute('stroke-width', '2')
      path.setAttribute('marker-end', `url(#flow-arrowhead-${meta.id})`)
      path.setAttribute('opacity', '0.8')
      g.appendChild(path)

      const badge = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      badge.classList.add('flow-arrow-badge'); badge.setAttribute('r', '10')
      badge.setAttribute('fill', meta.color)
      g.appendChild(badge)

      const numText = document.createElementNS('http://www.w3.org/2000/svg', 'text')
      numText.classList.add('flow-arrow-num')
      numText.setAttribute('text-anchor', 'middle'); numText.setAttribute('dominant-baseline', 'central')
      numText.setAttribute('font-size', '10'); numText.setAttribute('font-weight', '700')
      numText.setAttribute('fill', '#fff'); numText.textContent = String(idx + 1)
      g.appendChild(numText)

      g.addEventListener('mouseenter', () => this._onArrowHover(meta))
      g.addEventListener('mouseleave', () => this._onArrowLeave())
      g.addEventListener('click', () => this._onArrowClick(meta))
      g.style.cursor = 'pointer'
      svg.appendChild(g)
    })

    wrapper.appendChild(svg)

    this._tooltip = document.createElement('div')
    this._tooltip.className = 'flow-tooltip'
    wrapper.appendChild(this._tooltip)
    this.container.appendChild(wrapper)

    this._buildLegend()

    if (this._resizeObserver) this._resizeObserver.disconnect()
    this._resizeObserver = new ResizeObserver(() => this._repositionArrows())
    this._resizeObserver.observe(wrapper)

    requestAnimationFrame(() => this._repositionArrows())
  }

  private _buildLegend() {
    const old = this.container.querySelector('.flow-legend')
    if (old) old.remove()
    const legend = document.createElement('div')
    legend.className = 'flow-legend'

    ARROW_META.forEach((meta, idx) => {
      const item = document.createElement('div')
      item.className = 'flow-legend-item'
      item.addEventListener('mouseenter', () => this._onArrowHover(meta))
      item.addEventListener('mouseleave', () => this._onArrowLeave())
      item.addEventListener('click', () => this._onArrowClick(meta))
      item.style.cursor = 'pointer'

      const num = document.createElement('div')
      num.className = 'flow-legend-num'; num.style.background = meta.color
      num.textContent = String(idx + 1)
      item.appendChild(num)

      const textWrap = document.createElement('div')
      textWrap.className = 'flow-legend-text'
      const label = document.createElement('div')
      label.className = 'flow-legend-label'; label.textContent = meta.label
      textWrap.appendChild(label)
      const desc = document.createElement('div')
      desc.className = 'flow-legend-desc'; desc.textContent = meta.tooltip
      textWrap.appendChild(desc)
      item.appendChild(textWrap)
      legend.appendChild(item)
    })
    this.container.appendChild(legend)
  }

  // -----------------------------------------------------------------------
  // Value updates
  // -----------------------------------------------------------------------

  private _updateValues() {
    if (!this._statements) return
    const boxes = FlowDiagram._computeBoxData(this._statements)
    for (const box of boxes) {
      for (const line of box.lines) {
        const el = this.container.querySelector<HTMLElement>(
          `.flow-box-value[data-box-id="${box.id}"][data-line-label="${line.label}"]`
        )
        if (el) el.textContent = fmt(line.value)
      }
    }
    this._updateArrowValues()
  }

  private _updateArrowValues() {
    if (!this._statements) return
    const { incomeStatement: is, cashFlowStatement: cf, balanceSheet: bs, equityStatement: eq } = this._statements
    this._arrowValues = {
      netIncome: is.netIncome,
      wcDelta: cf.operatingTotal - is.netIncome,
      netChange: cf.netChange,
      totalEquity: bs.totalEquity,
      dividends: 0,
    }
    if (eq) {
      const divAcct = eq.accounts.find(a => a.name === 'Dividends Declared')
      if (divAcct) this._arrowValues['dividends'] = Math.abs(divAcct.change)
    }
  }

  // -----------------------------------------------------------------------
  // Sub-account breakdown rendering
  // -----------------------------------------------------------------------

  private _renderSubDetails() {
    this.container.querySelectorAll('.flow-box-details').forEach(el => { el.innerHTML = '' })
    if (!this._lastManifest || this._lastManifest.length === 0) return

    const acctLookup = new Map(this.defs.map(d => [d.name, d]))
    const typeToBox: Record<string, string> = {
      Asset: 'bs', Liability: 'bs', Equity: 'bs', Revenue: 'is', Expense: 'is',
    }
    const subtypeLabels: Record<string, string> = {
      'Asset-current': 'Current Assets', 'Asset-noncurrent': 'Non-Current Assets',
      'Liability-current': 'Current Liabilities', 'Liability-noncurrent': 'Non-Current Liabilities',
      'Equity-contributed': 'Contributed Capital', 'Equity-retained': 'Retained Earnings',
      'Equity-reserves': 'Reserves', 'Revenue-operating': 'Operating Revenue',
      'Revenue-other': 'Other Revenue', 'Expense-cogs': 'Cost of Goods Sold',
      'Expense-operating': 'Operating Expenses', 'Expense-other': 'Other Expenses',
      'Expense-tax': 'Tax Expense',
    }

    const grouped: Record<string, Record<string, ManifestItem[]>> = {}

    for (const change of this._lastManifest) {
      const def = acctLookup.get(change.account)
      if (!def) continue
      const boxId = typeToBox[def.type]
      if (!boxId) continue

      const subtypeKey = `${def.type}-${def.subtype || 'other'}`
      const subtypeLabel = subtypeLabels[subtypeKey] ?? def.subtype ?? def.type

      if (!grouped[boxId]) grouped[boxId] = {}
      if (!grouped[boxId][subtypeLabel]) grouped[boxId]![subtypeLabel] = []
      grouped[boxId]![subtypeLabel]!.push(change)

      if (def.type === 'Equity') {
        if (!grouped['eq']) grouped['eq'] = {}
        if (!grouped['eq']![subtypeLabel]) grouped['eq']![subtypeLabel] = []
        grouped['eq']![subtypeLabel]!.push(change)
      }
    }

    for (const [boxId, subcats] of Object.entries(grouped)) {
      const container = this.container.querySelector(`.flow-box-details[data-box-id="${boxId}"]`)
      if (!container) continue
      for (const [subcatLabel, changes] of Object.entries(subcats)) {
        const subHeader = document.createElement('div')
        subHeader.className = 'flow-box-sub-header'; subHeader.textContent = subcatLabel
        container.appendChild(subHeader)
        for (const change of changes) {
          const row = document.createElement('div')
          row.className = 'flow-box-detail-row'
          const label = document.createElement('span')
          label.className = 'flow-box-detail-label'; label.textContent = change.account
          const val = document.createElement('span')
          const absDelta = Math.abs(Math.round(change.delta))
          val.className = 'flow-box-detail-value ' + (change.delta >= 0 ? 'positive' : 'negative')
          val.textContent = (change.delta >= 0 ? '+' : '−') + absDelta.toLocaleString('en-US')
          row.appendChild(label); row.appendChild(val)
          container.appendChild(row)
        }
      }
    }

    requestAnimationFrame(() => this._repositionArrows())
  }

  // -----------------------------------------------------------------------
  // Arrow positioning
  // -----------------------------------------------------------------------

  private _repositionArrows() {
    const svg = this.container.querySelector<SVGSVGElement>('.flow-arrows')
    const wrapper = this.container.querySelector<HTMLElement>('.flow-diagram')
    if (!svg || !wrapper) return

    const wrapperRect = wrapper.getBoundingClientRect()
    svg.setAttribute('viewBox', `0 0 ${wrapperRect.width} ${wrapperRect.height}`)
    svg.style.width = wrapperRect.width + 'px'
    svg.style.height = wrapperRect.height + 'px'

    const boxRects: Record<string, BoxRect> = {}
    for (const id of ['bs', 'is', 'cf', 'eq']) {
      const el = this.container.querySelector<HTMLElement>(`#flow-box-${id}`)
      if (!el) continue
      const r = el.getBoundingClientRect()
      boxRects[id] = {
        x: r.left - wrapperRect.left, y: r.top - wrapperRect.top,
        w: r.width, h: r.height,
        cx: r.left - wrapperRect.left + r.width / 2,
        cy: r.top - wrapperRect.top + r.height / 2,
      }
    }

    for (const meta of ARROW_META) {
      const from = boxRects[meta.fromBox]
      const to = boxRects[meta.toBox]
      if (!from || !to) continue
      const g = this.container.querySelector<SVGGElement>(`[data-arrow-id="${meta.id}"]`)
      if (!g) continue

      const { p0, cp1, cp2, p3 } = this._computeCurve(meta, from, to)
      const path = g.querySelector<SVGPathElement>('.flow-arrow-path')
      if (path) path.setAttribute('d', `M${p0.x},${p0.y} C${cp1.x},${cp1.y} ${cp2.x},${cp2.y} ${p3.x},${p3.y}`)

      const mid = FlowDiagram._cubicPoint(p0, cp1, cp2, p3, meta.badgeT ?? 0.5)
      const badge = g.querySelector<SVGCircleElement>('.flow-arrow-badge')
      const numText = g.querySelector<SVGTextElement>('.flow-arrow-num')
      if (badge) { badge.setAttribute('cx', String(mid.x)); badge.setAttribute('cy', String(mid.y)) }
      if (numText) { numText.setAttribute('x', String(mid.x)); numText.setAttribute('y', String(mid.y)) }
    }

    this._updateArrowValues()
  }

  private _computeCurve(meta: ArrowMeta, from: BoxRect, to: BoxRect): CurvePoints {
    if (meta.id === 'income-to-bs') {
      const p0 = { x: from.x + from.w, y: from.cy - 8 }
      const p3 = { x: to.x, y: to.cy - 8 }
      const gap = p3.x - p0.x
      meta.badgeT = 0.5
      return { p0, cp1: { x: p0.x + gap * 0.35, y: p0.y - 30 }, cp2: { x: p3.x - gap * 0.35, y: p3.y - 30 }, p3 }
    }
    if (meta.id === 'income-to-cf') {
      const p0 = { x: from.x + from.w, y: from.y + from.h - 16 }
      const p3 = { x: to.x, y: to.y + 16 }
      meta.badgeT = 0.45
      return { p0, cp1: { x: p0.x + 60, y: p0.y + 40 }, cp2: { x: p3.x - 60, y: p3.y - 40 }, p3 }
    }
    if (meta.id === 'bs-to-cf') {
      const p0 = { x: from.cx + 20, y: from.y + from.h }
      const p3 = { x: to.cx + 20, y: to.y }
      const gap = p3.y - p0.y
      meta.badgeT = 0.5
      return { p0, cp1: { x: p0.x + 40, y: p0.y + gap * 0.3 }, cp2: { x: p3.x + 40, y: p3.y - gap * 0.3 }, p3 }
    }
    if (meta.id === 'cf-to-bs') {
      const p0 = { x: from.cx - 20, y: from.y }
      const p3 = { x: to.cx - 20, y: to.y + to.h }
      const gap = p0.y - p3.y
      meta.badgeT = 0.5
      return { p0, cp1: { x: p0.x - 40, y: p0.y - gap * 0.3 }, cp2: { x: p3.x - 40, y: p3.y + gap * 0.3 }, p3 }
    }
    if (meta.id === 'is-to-eq') {
      const p0 = { x: from.cx - 20, y: from.y + from.h }
      const p3 = { x: to.cx - 20, y: to.y }
      const gap = p3.y - p0.y
      meta.badgeT = 0.5
      return { p0, cp1: { x: p0.x - 40, y: p0.y + gap * 0.3 }, cp2: { x: p3.x - 40, y: p3.y - gap * 0.3 }, p3 }
    }
    if (meta.id === 'eq-to-bs') {
      const p0 = { x: from.x + from.w, y: from.y + 16 }
      const p3 = { x: to.x, y: to.y + to.h - 16 }
      meta.badgeT = 0.55
      return { p0, cp1: { x: p0.x + 60, y: p0.y - 40 }, cp2: { x: p3.x - 60, y: p3.y + 40 }, p3 }
    }
    if (meta.id === 'cf-to-eq') {
      const p0 = { x: from.x, y: from.cy + 8 }
      const p3 = { x: to.x + to.w, y: to.cy + 8 }
      const gap = p0.x - p3.x
      meta.badgeT = 0.5
      return { p0, cp1: { x: p0.x - gap * 0.35, y: p0.y + 30 }, cp2: { x: p3.x + gap * 0.35, y: p3.y + 30 }, p3 }
    }
    meta.badgeT = 0.5
    return { p0: { x: from.cx, y: from.cy }, cp1: { x: from.cx, y: from.cy }, cp2: { x: to.cx, y: to.cy }, p3: { x: to.cx, y: to.cy } }
  }

  private static _cubicPoint(p0: Point, cp1: Point, cp2: Point, p3: Point, t: number): Point {
    const mt = 1 - t
    return {
      x: mt * mt * mt * p0.x + 3 * mt * mt * t * cp1.x + 3 * mt * t * t * cp2.x + t * t * t * p3.x,
      y: mt * mt * mt * p0.y + 3 * mt * mt * t * cp1.y + 3 * mt * t * t * cp2.y + t * t * t * p3.y,
    }
  }

  // -----------------------------------------------------------------------
  // Simulation animation
  // -----------------------------------------------------------------------

  private _togglePlay() {
    if (this._isPlaying) this._stopSim()
    else this._replay()
  }

  private _replay() {
    this._stopSim()
    if (!this._lastManifest || this._lastManifest.length === 0) return
    const affected = FlowDiagram._identifyAffectedArrows(this._lastManifest)
    if (affected.size === 0) return

    const order = ['is-to-eq', 'income-to-bs', 'income-to-cf', 'bs-to-cf', 'cf-to-bs', 'eq-to-bs', 'cf-to-eq']
    const queue = order.filter(id => affected.has(id))
    if (queue.length === 0) return

    this._isPlaying = true
    const playBtn = this.container.querySelector<HTMLButtonElement>('#sim-play')
    if (playBtn) { playBtn.innerHTML = '&#9646;&#9646; Pause'; playBtn.classList.add('playing') }
    this._setStatus('Playing…')

    for (const meta of ARROW_META) {
      const g = this.container.querySelector<SVGGElement>(`[data-arrow-id="${meta.id}"]`)
      if (!g) continue
      const path = g.querySelector<SVGPathElement>('.flow-arrow-path')
      if (path) path.setAttribute('opacity', affected.has(meta.id) ? '0.25' : '0.1')
    }

    const controller = new AbortController()
    this._simAbort = controller
    this._runSimQueue(queue, controller.signal)
  }

  private async _runSimQueue(queue: string[], signal: AbortSignal) {
    for (let i = 0; i < queue.length; i++) {
      if (signal.aborted) return
      await this._animateOneArrow(queue[i]!, signal)
      if (signal.aborted) return
      await this._wait(this._simSpeed * 0.25, signal)
    }
    this._isPlaying = false
    const playBtn = this.container.querySelector<HTMLButtonElement>('#sim-play')
    if (playBtn) { playBtn.innerHTML = '&#9654; Play'; playBtn.classList.remove('playing') }
    this._setStatus('✓ Complete')
    setTimeout(() => this._setStatus(''), 2000)
    for (const meta of ARROW_META) {
      const g = this.container.querySelector<SVGGElement>(`[data-arrow-id="${meta.id}"]`)
      if (!g) continue
      const path = g.querySelector<SVGPathElement>('.flow-arrow-path')
      if (path) path.setAttribute('opacity', '0.8')
    }
  }

  private _animateOneArrow(arrowId: string, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      if (signal.aborted) { resolve(); return }
      const meta = ARROW_META.find(m => m.id === arrowId)
      if (!meta) { resolve(); return }
      const g = this.container.querySelector<SVGGElement>(`[data-arrow-id="${arrowId}"]`)
      if (!g) { resolve(); return }
      const path = g.querySelector<SVGPathElement>('.flow-arrow-path')
      const pathD = path?.getAttribute('d')
      if (!pathD) { resolve(); return }

      const speed = this._simSpeed
      const sourceBox = this.container.querySelector<HTMLElement>(`#flow-box-${meta.fromBox}`)
      if (sourceBox) sourceBox.classList.add('flow-box-highlight')

      if (path) {
        path.setAttribute('opacity', '1')
        path.setAttribute('stroke-width', '3')
        path.setAttribute('filter', 'url(#flow-glow)')
      }

      const svg = this.container.querySelector<SVGSVGElement>('.flow-arrows')
      if (!svg) { resolve(); return }

      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      dot.setAttribute('r', '6'); dot.setAttribute('fill', meta.color); dot.setAttribute('opacity', '0.9')

      const dotLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text')
      dotLabel.setAttribute('text-anchor', 'middle'); dotLabel.setAttribute('font-size', '10')
      dotLabel.setAttribute('font-weight', '700'); dotLabel.setAttribute('fill', meta.color)
      dotLabel.setAttribute('dy', '-12')

      const val = this._arrowValues[meta.valueKey]
      if (val !== undefined && val !== 0) dotLabel.textContent = '$' + fmt(Math.abs(val))

      const animDot = document.createElementNS('http://www.w3.org/2000/svg', 'animateMotion')
      animDot.setAttribute('dur', speed + 'ms'); animDot.setAttribute('fill', 'freeze')
      animDot.setAttribute('path', pathD); dot.appendChild(animDot)

      const animLabel = document.createElementNS('http://www.w3.org/2000/svg', 'animateMotion')
      animLabel.setAttribute('dur', speed + 'ms'); animLabel.setAttribute('fill', 'freeze')
      animLabel.setAttribute('path', pathD); dotLabel.appendChild(animLabel)

      svg.appendChild(dot); svg.appendChild(dotLabel)

      const cleanup = () => {
        if (signal.aborted) { dot.remove(); dotLabel.remove(); resolve(); return }
        const destBox = this.container.querySelector<HTMLElement>(`#flow-box-${meta.toBox}`)
        if (destBox) destBox.classList.add('flow-box-highlight')
        if (path) { path.setAttribute('stroke-width', '2'); path.removeAttribute('filter'); path.setAttribute('opacity', '0.6') }
        if (sourceBox) setTimeout(() => sourceBox.classList.remove('flow-box-highlight'), 300)
        setTimeout(() => {
          if (destBox) destBox.classList.remove('flow-box-highlight')
          dot.remove(); dotLabel.remove(); resolve()
        }, 400)
      }
      setTimeout(cleanup, speed + 50)
    })
  }

  private _stopSim() {
    if (this._simAbort) { this._simAbort.abort(); this._simAbort = null }
    this._isPlaying = false
    const playBtn = this.container.querySelector<HTMLButtonElement>('#sim-play')
    if (playBtn) { playBtn.innerHTML = '&#9654; Play'; playBtn.classList.remove('playing') }
    this._setStatus('')

    for (const meta of ARROW_META) {
      const g = this.container.querySelector<SVGGElement>(`[data-arrow-id="${meta.id}"]`)
      if (!g) continue
      const path = g.querySelector<SVGPathElement>('.flow-arrow-path')
      if (path) { path.setAttribute('opacity', '0.8'); path.setAttribute('stroke-width', '2'); path.removeAttribute('filter') }
    }
    const svg = this.container.querySelector<SVGSVGElement>('.flow-arrows')
    if (svg) {
      svg.querySelectorAll('circle:not(.flow-arrow-badge)').forEach(c => c.remove())
      svg.querySelectorAll('text:not(.flow-arrow-num)').forEach(t => t.remove())
    }
    this.container.querySelectorAll('.flow-box-highlight').forEach(el => el.classList.remove('flow-box-highlight'))
  }

  private _wait(ms: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      if (signal.aborted) { resolve(); return }
      const id = setTimeout(resolve, ms)
      signal.addEventListener('abort', () => { clearTimeout(id); resolve() }, { once: true })
    })
  }

  private _setStatus(text: string) {
    const el = this.container.querySelector<HTMLElement>('#sim-status')
    if (!el) return
    el.textContent = text
    el.classList.toggle('visible', text.length > 0)
  }

  // -----------------------------------------------------------------------
  // Hover, click, tooltips
  // -----------------------------------------------------------------------

  private _onArrowHover(meta: ArrowMeta) {
    this._hoveredArrow = meta.id
    const g = this.container.querySelector<SVGGElement>(`[data-arrow-id="${meta.id}"]`)
    if (g) {
      const path = g.querySelector<SVGPathElement>('.flow-arrow-path')
      if (path) { path.setAttribute('stroke-width', '4'); path.setAttribute('opacity', '1'); path.setAttribute('filter', 'url(#flow-glow)') }
    }
    let text = this._activeArrow === meta.id ? meta.detail : meta.tooltip
    const val = this._arrowValues[meta.valueKey]
    if (val !== undefined) text += '\n\nCurrent value: $' + fmt(val)
    this._showTooltip(text)
  }

  private _onArrowLeave() {
    if (this._hoveredArrow) {
      const g = this.container.querySelector<SVGGElement>(`[data-arrow-id="${this._hoveredArrow}"]`)
      if (g) {
        const path = g.querySelector<SVGPathElement>('.flow-arrow-path')
        if (path) {
          path.setAttribute('stroke-width', '2'); path.setAttribute('opacity', '0.8')
          if (!this._animatingArrows.has(this._hoveredArrow)) path.removeAttribute('filter')
        }
      }
    }
    this._hoveredArrow = null
    this._hideTooltip()
  }

  private _onArrowClick(meta: ArrowMeta) {
    this._activeArrow = this._activeArrow === meta.id ? null : meta.id
    if (this._hoveredArrow === meta.id) {
      this._showTooltip(this._activeArrow === meta.id ? meta.detail : meta.tooltip)
    }
  }

  private _showTooltip(text: string) {
    if (!this._tooltip) return
    this._tooltip.style.whiteSpace = 'pre-line'
    this._tooltip.textContent = text
    this._tooltip.style.opacity = '1'

    if (!this._tooltipMoveHandler) {
      this._tooltipMoveHandler = (e: MouseEvent) => {
        const rect = this.container.getBoundingClientRect()
        let x = e.clientX - rect.left + 12
        let y = e.clientY - rect.top - 10
        if (x + 300 > rect.width) x = e.clientX - rect.left - 312
        if (y < 0) y = 10
        if (this._tooltip) { this._tooltip.style.left = x + 'px'; this._tooltip.style.top = y + 'px' }
      }
      this.container.addEventListener('mousemove', this._tooltipMoveHandler)
    }
  }

  private _hideTooltip() {
    if (this._tooltip) this._tooltip.style.opacity = '0'
  }
}

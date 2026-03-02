import { useSimulatorStore } from '@/store/simulatorStore'
import { TOPICS } from '@/data/topics'
import { SAMPLE_COMPANIES } from '@/data/sampleCompanies'

export function Toolbar() {
  const {
    mode, setMode,
    vizMode, setVizMode,
    activeTab, setActiveTab,
    selectedTopic, setSelectedTopic,
    selectedCompany, setSelectedCompany,
    cashFlowMethod, setCashFlowMethod,
    sensitivityPanelVisible, setSensitivityPanelVisible,
    setPolicyModalVisible,
    drawerVisible, setDrawerVisible,
    undo, redo, reset,
    historyIndex, history,
    isBalanced,
  } = useSimulatorStore()

  const canUndo = historyIndex > 0
  const canRedo = historyIndex < history.length - 1

  return (
    <header className="toolbar">
      <div className="toolbar-top">
        <div className="toolbar-brand">
          <div className="toolbar-brand-text">
            <span className="toolbar-brand-name">Financial Accounting Simulator</span>
            <span className="toolbar-brand-subtitle">Interactive Learning Platform</span>
            <span className="toolbar-brand-author">Imran Dar</span>
          </div>
        </div>
        <div className="toolbar-testimonial">
          <div className="toolbar-testimonial-avatar">EB</div>
          <div className="toolbar-testimonial-content">
            <span className="toolbar-testimonial-quote">&ldquo;I couldn&apos;t take it&rdquo;</span>
            <span className="toolbar-testimonial-name">Elena Bafani</span>
          </div>
        </div>
        <div
          id="equation-check"
          className={`equation-check ${isBalanced ? 'balanced' : 'unbalanced'}`}
          title={isBalanced ? 'A = L + E ✓' : 'A ≠ L + E ✗'}
        />
        <button className="btn-icon" title="Settings">&#9881;</button>
      </div>

      <div className="toolbar-tabs">
        <button
          className={`tab-btn ${activeTab === 'statements' ? 'active' : ''}`}
          onClick={() => setActiveTab('statements')}
        >
          &#9635; Statements
        </button>
        <button
          className={`tab-btn ${activeTab === 'ma-simulator' ? 'active' : ''}`}
          onClick={() => setActiveTab('ma-simulator')}
        >
          &#9889; M&amp;A Deals
        </button>
      </div>

      {activeTab === 'statements' && (
        <div className="toolbar-controls active-controls" data-tab="statements">
          <div className="mode-toggle">
            <button
              className={`btn ${mode === 'transaction' ? 'active' : ''}`}
              onClick={() => setMode('transaction')}
              title="Record journal entries"
            >
              Transaction
            </button>
            <button
              className={`btn ${mode === 'whatif' ? 'active' : ''}`}
              onClick={() => setMode('whatif')}
              title="Edit values directly"
            >
              What-If
            </button>
          </div>

          <div className="viz-toggle">
            <button
              className={`btn ${vizMode === 'instant' ? 'active' : ''}`}
              onClick={() => setVizMode('instant')}
              title="Changes appear instantly"
            >
              Instant
            </button>
            <button
              className={`btn ${vizMode === 'animated' ? 'active' : ''}`}
              onClick={() => setVizMode('animated')}
              title="Animated step-by-step"
            >
              Animated
            </button>
          </div>

          <div className="toolbar-sep" />

          <select
            title="Select a textbook topic"
            value={selectedTopic}
            onChange={e => setSelectedTopic(e.target.value)}
          >
            <option value="">All Topics</option>
            {TOPICS.map(t => (
              <option key={t.id} value={t.id}>Ch {t.chapter}: {t.label}</option>
            ))}
          </select>

          <select
            title="Select a company"
            value={selectedCompany}
            onChange={e => setSelectedCompany(e.target.value)}
          >
            {SAMPLE_COMPANIES.map(c => (
              <option key={c.name} value={c.name}>{c.name}</option>
            ))}
          </select>

          <select
            title="Cash flow method"
            value={cashFlowMethod}
            onChange={e => setCashFlowMethod(e.target.value as 'indirect' | 'direct')}
          >
            <option value="indirect">Indirect Method</option>
            <option value="direct">Direct Method</option>
          </select>

          <div className="toolbar-sep" />

          <button
            className={`btn ${sensitivityPanelVisible ? 'active' : ''}`}
            onClick={() => setSensitivityPanelVisible(!sensitivityPanelVisible)}
            title="Sensitivity Analysis"
          >
            Sensitivity
          </button>

          <div className="toolbar-group">
            <button className="btn" title="Compare accounting policies" onClick={() => setPolicyModalVisible(true)}>Compare</button>
            <button
              className={`btn ${drawerVisible ? 'active' : ''}`}
              onClick={() => setDrawerVisible(!drawerVisible)}
              title="Toggle transaction panel"
            >
              Record
            </button>
          </div>

          <div className="toolbar-sep" />

          <div className="toolbar-group">
            <button
              className="btn-icon"
              onClick={undo}
              disabled={!canUndo}
              title="Undo"
              aria-label="Undo"
            >
              &#8630;
            </button>
            <button
              className="btn-icon"
              onClick={redo}
              disabled={!canRedo}
              title="Redo"
              aria-label="Redo"
            >
              &#8631;
            </button>
            <button
              className="btn-icon"
              onClick={reset}
              title="Reset to starting state"
              aria-label="Reset"
            >
              &#10226;
            </button>
          </div>
        </div>
      )}
    </header>
  )
}

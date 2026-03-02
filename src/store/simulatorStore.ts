import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Balances, Sensitivities, JournalEntry } from '@/types'
import { CHART_OF_ACCOUNTS } from '@/data/chartOfAccounts'
import { SAMPLE_COMPANIES } from '@/data/sampleCompanies'
import { TRANSACTION_TEMPLATES } from '@/data/transactions'
import { createBalances, executeTransaction, checkEquation } from '@/engines/accountingEngine'

const DEFAULT_COMPANY = 'Sound & Light Pty Ltd'

const DEFAULT_SENSITIVITIES: Sensitivities = {
  revenueScale: 1.0,
  cogsPercent: 0.4,
  opexScale: 1.0,
  interestRate: 0.05,
  taxRate: 0.25,
}

function loadCompanyBalances(companyName: string): Balances {
  const base = createBalances(CHART_OF_ACCOUNTS)
  const company = SAMPLE_COMPANIES.find(c => c.name === companyName)
  if (!company) return base
  return { ...base, ...(company.balances as Balances) }
}

interface SimulatorState {
  // Ledger state
  balances: Balances
  beginningBalances: Balances
  history: Balances[]
  historyIndex: number

  // Last recorded journal entry (for display)
  lastEntry: JournalEntry | null

  // UI state
  mode: 'transaction' | 'whatif'
  vizMode: 'instant' | 'animated'
  activeTab: 'statements' | 'ma-simulator'
  drawerVisible: boolean
  sensitivityPanelVisible: boolean
  policyModalVisible: boolean

  // Selectors
  selectedTopic: string
  selectedCompany: string
  cashFlowMethod: 'indirect' | 'direct'

  // Sensitivity overrides
  sensitivities: Sensitivities

  // Computed
  isBalanced: boolean

  // Actions
  recordTransaction: (templateId: string, params: Record<string, number>) => void
  undo: () => void
  redo: () => void
  reset: () => void
  setMode: (mode: 'transaction' | 'whatif') => void
  setVizMode: (mode: 'instant' | 'animated') => void
  setActiveTab: (tab: 'statements' | 'ma-simulator') => void
  setDrawerVisible: (v: boolean) => void
  setSensitivityPanelVisible: (v: boolean) => void
  setPolicyModalVisible: (v: boolean) => void
  setSelectedTopic: (topic: string) => void
  setSelectedCompany: (name: string) => void
  setCashFlowMethod: (method: 'indirect' | 'direct') => void
  setWhatIfBalance: (accountName: string, newBalance: number) => void
  setSensitivity: (key: keyof Sensitivities, value: number) => void
  resetSensitivities: () => void
  loadCompany: (name: string) => void
}

export const useSimulatorStore = create<SimulatorState>()(
  persist(
    (set, get) => {
      const initialBalances = loadCompanyBalances(DEFAULT_COMPANY)

      return {
        balances: initialBalances,
        beginningBalances: initialBalances,
        history: [initialBalances],
        historyIndex: 0,
        lastEntry: null,
        mode: 'transaction',
        vizMode: 'instant',
        activeTab: 'statements',
        drawerVisible: true,
        sensitivityPanelVisible: false,
        policyModalVisible: false,
        selectedTopic: '',
        selectedCompany: DEFAULT_COMPANY,
        cashFlowMethod: 'indirect',
        sensitivities: DEFAULT_SENSITIVITIES,
        isBalanced: true,

        recordTransaction(templateId, params) {
          const template = TRANSACTION_TEMPLATES.find(t => t.id === templateId)
          if (!template) return
          try {
            const { balances, history, historyIndex } = get()
            const { balances: next, entry } = executeTransaction(balances, CHART_OF_ACCOUNTS, template, params)
            const newHistory = history.slice(0, historyIndex + 1)
            newHistory.push(next)
            set({
              balances: next,
              history: newHistory,
              historyIndex: newHistory.length - 1,
              lastEntry: entry,
              isBalanced: checkEquation(next, CHART_OF_ACCOUNTS),
            })
          } catch (e) {
            console.error('Transaction failed:', e)
          }
        },

        undo() {
          const { history, historyIndex } = get()
          if (historyIndex <= 0) return
          const newIndex = historyIndex - 1
          const prev = history[newIndex]
          set({ balances: prev, historyIndex: newIndex, isBalanced: checkEquation(prev, CHART_OF_ACCOUNTS) })
        },

        redo() {
          const { history, historyIndex } = get()
          if (historyIndex >= history.length - 1) return
          const newIndex = historyIndex + 1
          const next = history[newIndex]
          set({ balances: next, historyIndex: newIndex, isBalanced: checkEquation(next, CHART_OF_ACCOUNTS) })
        },

        reset() {
          const newBalances = loadCompanyBalances(get().selectedCompany)
          set({
            balances: newBalances,
            beginningBalances: newBalances,
            history: [newBalances],
            historyIndex: 0,
            lastEntry: null,
            sensitivities: DEFAULT_SENSITIVITIES,
            isBalanced: true,
          })
        },

        setMode: (mode) => set({ mode }),
        setVizMode: (vizMode) => set({ vizMode }),
        setActiveTab: (activeTab) => set({ activeTab }),
        setDrawerVisible: (drawerVisible) => set({ drawerVisible }),
        setSensitivityPanelVisible: (sensitivityPanelVisible) => set({ sensitivityPanelVisible }),
        setPolicyModalVisible: (policyModalVisible) => set({ policyModalVisible }),
        setSelectedTopic: (selectedTopic) => set({ selectedTopic }),
        setCashFlowMethod: (cashFlowMethod) => set({ cashFlowMethod }),

        setSelectedCompany(name) {
          set({ selectedCompany: name })
          get().loadCompany(name)
        },

        setWhatIfBalance(accountName, newBalance) {
          const next = { ...get().balances, [accountName]: newBalance }
          set({ balances: next, isBalanced: checkEquation(next, CHART_OF_ACCOUNTS) })
        },

        setSensitivity(key, value) {
          set(state => ({ sensitivities: { ...state.sensitivities, [key]: value } }))
        },

        resetSensitivities: () => set({ sensitivities: DEFAULT_SENSITIVITIES }),

        loadCompany(name) {
          const newBalances = loadCompanyBalances(name)
          set({
            balances: newBalances,
            beginningBalances: newBalances,
            history: [newBalances],
            historyIndex: 0,
            lastEntry: null,
            isBalanced: checkEquation(newBalances, CHART_OF_ACCOUNTS),
          })
        },
      }
    },
    { name: 'fas-simulator' }
  )
)

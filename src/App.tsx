import { useSimulatorStore } from '@/store/simulatorStore'
import { Toolbar } from '@/components/shell/Toolbar'
import { StatementsPage } from '@/pages/StatementsPage'
import { MASimulatorPage } from '@/pages/MASimulatorPage'

export default function App() {
  const activeTab = useSimulatorStore(s => s.activeTab)

  return (
    <div id="app">
      <Toolbar />
      {activeTab === 'statements' && <StatementsPage />}
      {activeTab === 'ma-simulator' && <MASimulatorPage />}
    </div>
  )
}

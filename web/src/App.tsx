import { HashRouter, Route, Routes } from 'react-router-dom'
import { StoreProvider } from './store/Store'
import { FeedbackProvider } from './components/feedback'
import Settings from './pages/Settings'
import Receipt from './pages/Receipt'
import Layout from './components/Layout'
import Landing from './landing/Landing'
import ResidentApp from './resident/ResidentApp'
import Dashboard from './pages/Dashboard'
import Buildings from './pages/Buildings'
import BuildingDetail from './pages/BuildingDetail'
import UnitDetail from './pages/UnitDetail'
import Debtors from './pages/Debtors'
import Payments from './pages/Payments'
import Expenses from './pages/Expenses'
import Announcements from './pages/Announcements'
import Requests from './pages/Requests'
import BankImport from './pages/BankImport'
import Users from './pages/Users'
import { Empty } from './components/ui'

export default function App() {
  return (
    <StoreProvider>
      <FeedbackProvider>
      <HashRouter>
        <Routes>
          <Route index element={<Landing />} />
          <Route path="panel" element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="binalar" element={<Buildings />} />
            <Route path="binalar/:id" element={<BuildingDetail />} />
            <Route path="daire/:id" element={<UnitDetail />} />
            <Route path="borclular" element={<Debtors />} />
            <Route path="tahsilatlar" element={<Payments />} />
            <Route path="giderler" element={<Expenses />} />
            <Route path="duyurular" element={<Announcements />} />
            <Route path="talepler" element={<Requests />} />
            <Route path="banka" element={<BankImport />} />
            <Route path="kullanicilar" element={<Users />} />
            <Route path="ayarlar" element={<Settings />} />
            <Route path="makbuz/:id" element={<Receipt />} />
            <Route path="*" element={<Empty>Sayfa bulunamadı.</Empty>} />
          </Route>
          <Route path="sakin" element={<ResidentApp />} />
          <Route path="*" element={<Landing />} />
        </Routes>
      </HashRouter>
      </FeedbackProvider>
    </StoreProvider>
  )
}

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter, Route, Routes, Navigate } from 'react-router-dom'
import { ConfirmHost } from './components/confirm'
import { SeedRunner } from './components/SeedRunner'
import { QuestionsPromptHost } from './components/QuestionsPrompt'
import { LoginGate } from './components/LoginGate'
import { startCloudSync } from './lib/cloud'
import './index.css'
import { FxDefs } from './components/Fx'
import { Layout } from './components/Layout'
import { HomePage } from './pages/Home'
import { CheckInPage } from './pages/CheckIn'
import { CalendarPage } from './pages/Calendar'
import { NotebookPage } from './pages/Notebook'
import { SettingsPage } from './pages/Settings'
import { PortfolioPage } from './pages/Portfolio'
import { CarteiraPage } from './pages/Carteira'
import { MindMapPage } from './pages/MindMap'
import { FocusPage } from './pages/Focus'
import { RecoveryPage } from './pages/Recovery'
import { QuestionsPage } from './pages/Questions'
import { ReviewTodayPage } from './pages/ReviewToday'
import { SundayBossPage } from './components/SundayBoss'
import { PlacementPage } from './components/Maestria'
import { DuvidaPage } from './pages/Duvida'
import { EnglishPage } from './pages/English'

startCloudSync()
// Pede ao navegador para não apagar o banco local quando faltar espaço
void navigator.storage?.persist?.().catch(() => false)

// Na página publicada no claude.ai a URL não pode mudar: usa roteamento em memória
const Router = import.meta.env.VITE_ARTIFACT ? MemoryRouter : BrowserRouter

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FxDefs />
    <Router>
      <LoginGate>
      <Routes>
        {/* Check-in: tela cheia, separada do resto do site */}
        <Route path="checkin" element={<CheckInPage />} />
        {/* Sessão guiada: também em tela cheia */}
        <Route path="foco/:blockId" element={<FocusPage />} />
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="calendario" element={<CalendarPage />} />
          <Route path="caderno" element={<NotebookPage />} />
          <Route path="caderno/:noteId" element={<NotebookPage />} />
          <Route path="mapa" element={<MindMapPage />} />
          <Route path="materias" element={<MindMapPage tab="materias" />} />
          <Route path="portfolio" element={<PortfolioPage />} />
          <Route path="carteira" element={<CarteiraPage />} />
          <Route path="recuperacao" element={<RecoveryPage />} />
          <Route path="questoes" element={<QuestionsPage />} />
          <Route path="erros" element={<Navigate to="/recuperacao?aba=erros" replace />} />
          <Route path="revisar" element={<ReviewTodayPage />} />
          <Route path="chefao" element={<SundayBossPage />} />
          <Route path="nivelamento/:id" element={<PlacementPage />} />
          <Route path="duvida" element={<DuvidaPage />} />
          <Route path="ingles" element={<EnglishPage />} />
          <Route path="config" element={<SettingsPage />} />
        </Route>
      </Routes>
      </LoginGate>
      <ConfirmHost />
      <SeedRunner />
      <QuestionsPromptHost />
    </Router>
  </StrictMode>,
)

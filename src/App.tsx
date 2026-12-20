import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AuthContext.tsx';
import { Layout } from './components/Layout.tsx';
import { HomeAtlasPage } from './pages/HomeAtlasPage.tsx';
import { LocationDetailPage } from './pages/LocationDetailPage.tsx';
import { CamerasPage } from './pages/CamerasPage.tsx';
import { MapPage } from './pages/MapPage.tsx';
import { ExploreScanPage } from './pages/ExploreScanPage.tsx';
import { QuestsQuizzesPage } from './pages/QuestsQuizzesPage.tsx';
import { AssistantPage } from './pages/AssistantPage.tsx';
import { AdminPage, AuthPage, PrivacyPage, ProfilePage, SubmitPage } from './pages/AccountAdminPages.tsx';
import { DistrictDetailPage } from './pages/DistrictDetailPage.tsx';
import { FiguresPage } from './pages/FiguresPage.tsx';
import { CivilizationsPage } from './pages/CivilizationsPage.tsx';
import { TimelinePage } from './pages/TimelinePage.tsx';
import { SolarSystemPage } from './pages/SolarSystemPage.tsx';
import { MonitorPage } from './pages/MonitorPage.tsx';
import { ResearchPage } from './pages/ResearchPage.tsx';
import { CategoriesHubPage } from './pages/CategoriesHubPage.tsx';
import { ProvincesPage } from './pages/ProvincesPage.tsx';
import { ErasPage } from './pages/ErasPage.tsx';
import { TopicCategoryPage } from './pages/TopicCategoryPage.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Layout>
          <ErrorBoundary>
            <Routes>
              <Route path="/" element={<HomeAtlasPage />} />
              <Route path="/research" element={<ResearchPage />} />
              <Route path="/categories" element={<CategoriesHubPage />} />
              <Route path="/provinces" element={<ProvincesPage />} />
              <Route path="/eras" element={<ErasPage />} />
              <Route path="/collections/:slug" element={<TopicCategoryPage />} />
              <Route path="/figures" element={<FiguresPage />} />
              <Route path="/civilizations" element={<CivilizationsPage />} />
              <Route path="/timeline" element={<TimelinePage />} />
              <Route path="/solar-system" element={<SolarSystemPage />} />
              <Route path="/monitor" element={<MonitorPage />} />
              <Route path="/locations/:slug" element={<LocationDetailPage />} />
              <Route path="/map" element={<MapPage />} />
              <Route path="/scan" element={<ExploreScanPage />} />
              <Route path="/places/explore" element={<DistrictDetailPage />} />
              <Route path="/places/:placeId" element={<DistrictDetailPage />} />
              <Route path="/cameras" element={<CamerasPage />} />
              <Route path="/quests" element={<QuestsQuizzesPage />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/submit" element={<SubmitPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/observatory" element={<Navigate to="/" replace />} />
              <Route path="/app" element={<Navigate to="/" replace />} />
              <Route path="*" element={<HomeAtlasPage />} />
            </Routes>
          </ErrorBoundary>
        </Layout>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;

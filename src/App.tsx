import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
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
import { LearnPage } from './pages/LearnPage.tsx';
import { MinigamesPage } from './pages/MinigamesPage.tsx';
import { StudioComparePage } from './pages/StudioComparePage.tsx';
import { PassportPage } from './pages/PassportPage.tsx';
import { VoyagesPage } from './pages/VoyagesPage.tsx';
import { ExhibitionPage } from './pages/ExhibitionPage.tsx';
import { SoundscapePage } from './pages/SoundscapePage.tsx';
import { ChroniclePage } from './pages/ChroniclePage.tsx';
import { TopicsDirectoryPage } from './pages/TopicsDirectoryPage.tsx';
import { TopicSubjectPage } from './pages/TopicSubjectPage.tsx';
import { StructuresLabPage } from './pages/StructuresLabPage.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LanguageTranslator } from './components/LanguageTranslator.tsx';

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <LanguageTranslator />
        <Layout>
          <ErrorBoundary>
            <Routes>
              <Route path="/" element={<HomeAtlasPage />} />
              <Route path="/learn" element={<LearnPage />} />
              <Route path="/games" element={<MinigamesPage />} />
              <Route path="/studio" element={<StudioComparePage />} />
              <Route path="/passport" element={<PassportPage />} />
              <Route path="/voyages" element={<VoyagesPage />} />
              <Route path="/curate" element={<ExhibitionPage />} />
              <Route path="/soundscape" element={<SoundscapePage />} />
              <Route path="/chronicle" element={<ChroniclePage />} />
              <Route path="/topics" element={<TopicsDirectoryPage />} />
              <Route path="/topics/:category" element={<TopicsDirectoryPage />} />
              <Route path="/subject/:slug" element={<TopicSubjectPage />} />
              <Route path="/websites" element={<Navigate to="/topics" replace />} />
              <Route path="/site/:slug" element={<LegacySiteRedirect />} />
              <Route path="/structures" element={<StructuresLabPage />} />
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

function LegacySiteRedirect() {
  const { slug } = useParams<{ slug: string }>();
  return <Navigate to={slug ? `/subject/${slug}` : '/topics'} replace />;
}

export default App;

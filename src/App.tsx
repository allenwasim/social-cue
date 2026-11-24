import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AuthProvider } from '@/auth/AuthProvider';
import { RequireAuth } from '@/routes/RequireAuth';
import { RequireAdmin } from '@/routes/RequireAdmin';
import { PageLayout } from '@/components/layout';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/LoginPage';
import { FloorPage } from '@/pages/FloorPage';
import { GuestsPage } from '@/pages/GuestsPage';
import { PricingPage } from '@/pages/PricingPage';
import { Flip7Page } from '@/pages/Flip7Page';
import { SessionLogPage } from '@/pages/SessionLogPage';
import { StockPage } from '@/pages/StockPage';
import { AccountsPage } from '@/pages/AccountsPage';
import { ExpensesPage } from '@/pages/ExpensesPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { AdminPage } from '@/pages/AdminPage';
import { StatusRedirect } from '@/routes/StatusRedirect';
import { PublicPlayPage } from '@/pages/PublicPlayPage';
import { EventsTab } from '@/pages/website/EventsTab';
import { GamesTab } from '@/pages/website/GamesTab';
import { WebsiteIndex, WebsitePage } from '@/pages/website/WebsitePage';
import { GameArticlePage } from '@/pages/GameArticlePage';
import { GamesShelfPage } from '@/pages/GamesShelfPage';
import { NotFound } from '@/pages/NotFound';
import { SHELF_PATH } from '@/lib/seo';
import { FLOOR_PATH } from '@/routes/paths';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/home" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/status" element={<StatusRedirect />} />
          <Route path="/play/:gameId" element={<PublicPlayPage />} />
          <Route path="/games/:gameId" element={<GameArticlePage />} />
          <Route path={SHELF_PATH} element={<GamesShelfPage />} />

          <Route element={<RequireAuth />}>
            <Route element={<PageLayout />}>
              <Route path="/" element={<Navigate to={FLOOR_PATH} replace />} />
              <Route path={FLOOR_PATH} element={<FloorPage />} />
              <Route path="/guests" element={<GuestsPage />} />
              <Route path="/session-log" element={<SessionLogPage />} />
              <Route path="/stock" element={<StockPage />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/flip7" element={<Flip7Page />} />
              <Route path="/website" element={<WebsitePage />}>
                <Route index element={<WebsiteIndex />} />
                <Route path="games" element={<GamesTab />} />
                <Route element={<RequireAdmin />}>
                  <Route path="events" element={<EventsTab />} />
                </Route>
              </Route>
              <Route path="/games" element={<Navigate to="/website/games" replace />} />
              <Route path="/expenses" element={<ExpensesPage />} />

              <Route element={<RequireAdmin allowShareholder />}>
                <Route path="/accounts" element={<AccountsPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/dashboard" element={<DashboardPage />} />
              </Route>
              <Route element={<RequireAdmin />}>
                <Route path="/admin" element={<AdminPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

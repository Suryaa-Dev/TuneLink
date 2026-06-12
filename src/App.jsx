import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

// Layouts
import AppLayout from '@/components/layout/AppLayout.jsx'
import AuthLayout from '@/components/layout/AuthLayout.jsx'
import PublicLayout from '@/components/layout/PublicLayout.jsx'

// Auth guard
import ProtectedRoute from '@/components/shared/ProtectedRoute.jsx'

// PWA
import PWAInstallPrompt from '@/components/shared/PWAInstallPrompt.jsx'

// Pages
import LandingPage from '@/pages/LandingPage.jsx'
import LoginPage from '@/pages/LoginPage.jsx'
import RegisterPage from '@/pages/RegisterPage.jsx'
import DashboardPage from '@/pages/DashboardPage.jsx'
import ProfilePage from '@/pages/ProfilePage.jsx'
import PublicProfilePage from '@/pages/PublicProfilePage.jsx'
import PlaylistPage from '@/pages/PlaylistPage.jsx'
import InvitationsPage from '@/pages/InvitationsPage.jsx'
import NotificationsPage from '@/pages/NotificationsPage.jsx'
import SettingsPage from '@/pages/SettingsPage.jsx'
import NotFoundPage from '@/pages/NotFoundPage.jsx'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
    },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Public marketing page */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
          </Route>

          {/* Auth pages */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Public user profiles */}
          <Route element={<PublicLayout />}>
            <Route path="/u/:username" element={<PublicProfilePage />} />
          </Route>

          {/* ── Protected: requires auth ── */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard"      element={<DashboardPage />} />
              <Route path="/profile"        element={<ProfilePage />} />
              <Route path="/playlist/:id"   element={<PlaylistPage />} />
              <Route path="/invitations"    element={<InvitationsPage />} />
              <Route path="/notifications"  element={<NotificationsPage />} />
              <Route path="/settings"       element={<SettingsPage />} />
            </Route>
          </Route>

          {/* 404 */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>

        {/* PWA install prompt (mobile) */}
        <PWAInstallPrompt />
      </BrowserRouter>
    </QueryClientProvider>
  )
}

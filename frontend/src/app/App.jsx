import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import AuthProvider from '../features/auth/AuthProvider.jsx'
import { GuestRoute, ProtectedRoute } from '../features/auth/RouteGuards.jsx'
import DashboardPage from '../pages/dashboard/DashboardPage.jsx'
import LoginPage from '../pages/LoginPage.jsx'
import NotFoundPage from '../pages/NotFoundPage.jsx'
import PlaceholderPage from '../pages/PlaceholderPage.jsx'
import { DASHBOARD_PATH, LOGIN_PATH, placeholderItems } from './navigation.js'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<GuestRoute />}>
            <Route path={LOGIN_PATH} element={<LoginPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route index element={<Navigate to={DASHBOARD_PATH} replace />} />
              <Route path={DASHBOARD_PATH} element={<DashboardPage />} />
              {placeholderItems.map((item) => (
                <Route
                  key={item.path}
                  path={item.path}
                  element={<PlaceholderPage item={item} />}
                />
              ))}
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

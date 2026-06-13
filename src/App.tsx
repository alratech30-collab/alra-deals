import { lazy } from 'react'
import { Routes, Route } from 'react-router-dom'
import { PublicLayout } from '@/layouts/PublicLayout'
import { AdminLayout } from '@/layouts/AdminLayout'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { LoginPage } from '@/pages/LoginPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { ProtectedRoute } from '@/components/ProtectedRoute'

// Route-level code splitting keeps the initial bundle lean. The home page loads
// eagerly since it is the landing route; everything else is lazy.
const DealDetailsPage = lazy(() =>
  import('@/pages/DealDetailsPage').then((m) => ({ default: m.DealDetailsPage })),
)
const SearchPage = lazy(() =>
  import('@/pages/SearchPage').then((m) => ({ default: m.SearchPage })),
)
const CategoryPage = lazy(() =>
  import('@/pages/CategoryPage').then((m) => ({ default: m.CategoryPage })),
)
const ProfilePage = lazy(() =>
  import('@/pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
)
const OverviewPage = lazy(() =>
  import('@/pages/admin/OverviewPage').then((m) => ({ default: m.OverviewPage })),
)
const DealsManagementPage = lazy(() =>
  import('@/pages/admin/DealsManagementPage').then((m) => ({ default: m.DealsManagementPage })),
)
const CategoriesManagementPage = lazy(() =>
  import('@/pages/admin/CategoriesManagementPage').then((m) => ({ default: m.CategoriesManagementPage })),
)
const ProductsManagementPage = lazy(() =>
  import('@/pages/admin/ProductsManagementPage').then((m) => ({ default: m.ProductsManagementPage })),
)
const AddProductPage = lazy(() =>
  import('@/pages/admin/AddProductPage').then((m) => ({ default: m.AddProductPage })),
)
const MerchantsPage = lazy(() =>
  import('@/pages/admin/MerchantsPage').then((m) => ({ default: m.MerchantsPage })),
)
const AgentsPage = lazy(() =>
  import('@/pages/admin/AgentsPage').then((m) => ({ default: m.AgentsPage })),
)
const SourcesPage = lazy(() =>
  import('@/pages/admin/SourcesPage').then((m) => ({ default: m.SourcesPage })),
)
const UsersPage = lazy(() =>
  import('@/pages/admin/UsersPage').then((m) => ({ default: m.UsersPage })),
)
const AnalyticsPage = lazy(() =>
  import('@/pages/admin/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
)
const NotificationsPage = lazy(() =>
  import('@/pages/admin/NotificationsPage').then((m) => ({ default: m.NotificationsPage })),
)
const SettingsPage = lazy(() =>
  import('@/pages/admin/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)
const OnboardingPage = lazy(() =>
  import('@/pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage })),
)
const AuthCallbackPage = lazy(() =>
  import('@/pages/AuthCallbackPage').then((m) => ({ default: m.AuthCallbackPage })),
)

export default function App() {
  return (
    <Routes>
      {/* Auth (standalone, no public chrome) */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route
        path="/onboarding"
        element={
          <ProtectedRoute requireOnboarded={false}>
            <OnboardingPage />
          </ProtectedRoute>
        }
      />

      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="deal/:id" element={<DealDetailsPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="category/:parentSlug" element={<CategoryPage />} />
        <Route path="category/:parentSlug/:subSlug" element={<CategoryPage />} />
        <Route
          path="profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route
        path="/admin"
        element={
          <ProtectedRoute requireAdmin>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<OverviewPage />} />
        <Route path="deals" element={<DealsManagementPage />} />
        <Route path="categories" element={<CategoriesManagementPage />} />
        <Route path="products/new" element={<AddProductPage />} />
        <Route path="products" element={<ProductsManagementPage />} />
        <Route path="merchants" element={<MerchantsPage />} />
        <Route path="agents" element={<AgentsPage />} />
        <Route path="sources" element={<SourcesPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

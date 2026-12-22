import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import { UndoSnackbarProvider } from './context/UndoSnackbarContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import { CafeProvider } from './context/CafeContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { LocationProvider } from './context/LocationContext.jsx';
import { OwnerSidebarProvider } from './context/OwnerSidebarContext.jsx';
import ProtectedRoute from './components/common/ProtectedRoute.jsx';
import Navbar from './components/common/Navbar.jsx';
import PwaStatusBanner from './components/common/PwaStatusBanner.jsx';
import ForbiddenNotice from './components/common/ForbiddenNotice.jsx';
import UndoSnackbar from './components/common/UndoSnackbar.jsx';
import { RouteSkeleton } from './components/common/ListState.jsx';
import CartSwitchBanner from './components/cart/CartSwitchBanner.jsx';
import StickyTiffinBar from './components/cart/StickyTiffinBar.jsx';
import OrderNotificationWatcher from './components/order/OrderNotificationWatcher.jsx';
import HomePage from './pages/HomePage.jsx';
import BrowsePage from './pages/BrowsePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';

// Lazy-loaded heavy routes keep the initial storefront bundle fast and lean
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage.jsx'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage.jsx'));
const CreateCafePage = lazy(() => import('./pages/CreateCafePage.jsx'));
const CafeDashboardPage = lazy(() => import('./pages/CafeDashboardPage.jsx'));
const MenuManagementPage = lazy(() => import('./pages/MenuManagementPage.jsx'));
const CafeProfilePage = lazy(() => import('./pages/CafeProfilePage.jsx'));
const FoodDetailPage = lazy(() => import('./pages/FoodDetailPage.jsx'));
const CartPage = lazy(() => import('./pages/CartPage.jsx'));
const OrderHistoryPage = lazy(() => import('./pages/OrderHistoryPage.jsx'));
const OrderDetailPage = lazy(() => import('./pages/OrderDetailPage.jsx'));
const AddressesPage = lazy(() => import('./pages/AddressesPage.jsx'));
const DriverDashboardPage = lazy(() => import('./pages/DriverDashboardPage.jsx'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage.jsx'));
const FeedbackPage = lazy(() => import('./pages/FeedbackPage.jsx'));
const CommunityPage = lazy(() => import('./pages/CommunityPage.jsx'));

function OwnerSectionRoute({ section }) {
  return (
    <ProtectedRoute roles={['CAFE_OWNER', 'SUPER_ADMIN']}>
      <CafeDashboardPage section={section} />
    </ProtectedRoute>
  );
}

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <UndoSnackbarProvider>
          <AuthProvider>
            <SocketProvider>
              <CafeProvider>
                <CartProvider>
                  <LocationProvider>
                    <OwnerSidebarProvider>
                      <div className="app-shell">
                        <a href="#main-content" className="skip-link">
                          Skip to main content
                        </a>
                        <Navbar />
                        <PwaStatusBanner />
                        <ForbiddenNotice />
                        <CartSwitchBanner />
                        <OrderNotificationWatcher />
                        <main id="main-content" className="app-main" tabIndex={-1}>
                          <Suspense fallback={<RouteSkeleton />}>
                            <Routes>
                              <Route path="/" element={<HomePage />} />
                              <Route path="/login" element={<LoginPage />} />
                              <Route path="/register" element={<RegisterPage />} />
                              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                              <Route path="/reset-password" element={<ResetPasswordPage />} />
                              <Route
                                path="/driver/signup"
                                element={<RegisterPage defaultRole="DRIVER" />}
                              />

                              {/* Public storefront & discovery */}
                              <Route path="/browse" element={<BrowsePage />} />
                              <Route path="/cafe/:slug" element={<CafeProfilePage />} />
                              <Route path="/cafes/:cafeId" element={<CafeProfilePage />} />
                              <Route path="/foods/:foodId" element={<FoodDetailPage />} />

                              <Route path="/cart" element={<CartPage />} />

                              <Route
                                path="/orders"
                                element={
                                  <ProtectedRoute>
                                    <OrderHistoryPage />
                                  </ProtectedRoute>
                                }
                              />
                              <Route
                                path="/orders/:orderId"
                                element={
                                  <ProtectedRoute>
                                    <OrderDetailPage />
                                  </ProtectedRoute>
                                }
                              />

                              <Route
                                path="/addresses"
                                element={
                                  <ProtectedRoute>
                                    <AddressesPage />
                                  </ProtectedRoute>
                                }
                              />

                              <Route
                                path="/driver"
                                element={
                                  <ProtectedRoute roles={['DRIVER']}>
                                    <DriverDashboardPage />
                                  </ProtectedRoute>
                                }
                              />

                              <Route
                                path="/cafe/create"
                                element={
                                  <ProtectedRoute>
                                    <CreateCafePage />
                                  </ProtectedRoute>
                                }
                              />

                              {/* Owner Dashboard Sidebar Routes */}
                              <Route path="/owner" element={<Navigate to="/owner/orders" replace />} />
                              <Route
                                path="/owner/orders"
                                element={<OwnerSectionRoute section="rail" />}
                              />
                              <Route
                                path="/owner/menu"
                                element={<OwnerSectionRoute section="menu" />}
                              />
                              <Route
                                path="/owner/studio"
                                element={<OwnerSectionRoute section="studio" />}
                              />
                              <Route
                                path="/owner/analytics"
                                element={<OwnerSectionRoute section="analytics" />}
                              />
                              <Route
                                path="/owner/reviews"
                                element={<OwnerSectionRoute section="reviews" />}
                              />
                              <Route
                                path="/owner/subscription"
                                element={<OwnerSectionRoute section="subscription" />}
                              />
                              <Route
                                path="/owner/settings"
                                element={<OwnerSectionRoute section="settings" />}
                              />
                              <Route
                                path="/cafe/dashboard"
                                element={<Navigate to="/owner/orders" replace />}
                              />

                              <Route
                                path="/cafe/menu"
                                element={
                                  <ProtectedRoute roles={['CAFE_OWNER', 'SUPER_ADMIN']}>
                                    <MenuManagementPage />
                                  </ProtectedRoute>
                                }
                              />

                              <Route path="/admin" element={<AdminDashboardPage />} />
                              <Route path="/feedback" element={<FeedbackPage />} />
                              <Route path="/community" element={<CommunityPage />} />
                            </Routes>
                          </Suspense>
                        </main>
                        <StickyTiffinBar />
                        <UndoSnackbar />
                      </div>
                    </OwnerSidebarProvider>
                  </LocationProvider>
                </CartProvider>
              </CafeProvider>
            </SocketProvider>
          </AuthProvider>
        </UndoSnackbarProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;

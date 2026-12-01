import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { CafeProvider } from './context/CafeContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { LocationProvider } from './context/LocationContext.jsx';
import ProtectedRoute from './components/common/ProtectedRoute.jsx';
import Navbar from './components/common/Navbar.jsx';
import CartSwitchBanner from './components/cart/CartSwitchBanner.jsx';
import StickyTiffinBar from './components/cart/StickyTiffinBar.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import HomePage from './pages/HomePage.jsx';
import CreateCafePage from './pages/CreateCafePage.jsx';
import CafeDashboardPage from './pages/CafeDashboardPage.jsx';
import MenuManagementPage from './pages/MenuManagementPage.jsx';
import BrowsePage from './pages/BrowsePage.jsx';
import CafeProfilePage from './pages/CafeProfilePage.jsx';
import FoodDetailPage from './pages/FoodDetailPage.jsx';
import CartPage from './pages/CartPage.jsx';
import OrderHistoryPage from './pages/OrderHistoryPage.jsx';
import OrderDetailPage from './pages/OrderDetailPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';

function App() {
  return (
    <AuthProvider>
      <CafeProvider>
        <CartProvider>
          <LocationProvider>
            <div className="app-shell">
              <Navbar />
              <CartSwitchBanner />
              <main className="app-main">
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />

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
                    path="/cafe/create"
                    element={
                      <ProtectedRoute>
                        <CreateCafePage />
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/cafe/dashboard"
                    element={
                      <ProtectedRoute roles={['CAFE_OWNER', 'SUPER_ADMIN']}>
                        <CafeDashboardPage />
                      </ProtectedRoute>
                    }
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
                </Routes>
              </main>
              <StickyTiffinBar />
            </div>
          </LocationProvider>
        </CartProvider>
      </CafeProvider>
    </AuthProvider>
  );
}

export default App;

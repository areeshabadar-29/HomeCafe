import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { CafeProvider } from './context/CafeContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import ProtectedRoute from './components/common/ProtectedRoute.jsx';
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

function App() {
  return (
    <AuthProvider>
      <CafeProvider>
        <CartProvider>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Public discovery — browsable without an account. */}
            <Route path="/browse" element={<BrowsePage />} />
            <Route path="/cafes/:cafeId" element={<CafeProfilePage />} />
            <Route path="/foods/:foodId" element={<FoodDetailPage />} />

            {/* Cart is buildable without an account; CartPage itself sends
                the user to /login only when they try to check out. */}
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

            {/* Any signed-in user may open a café — that's what promotes
                them to CAFE_OWNER, so this is not role-gated. */}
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
                <ProtectedRoute roles={['CAFE_OWNER', 'ADMIN']}>
                  <CafeDashboardPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/cafe/menu"
              element={
                <ProtectedRoute roles={['CAFE_OWNER', 'ADMIN']}>
                  <MenuManagementPage />
                </ProtectedRoute>
              }
            />
          </Routes>
        </CartProvider>
      </CafeProvider>
    </AuthProvider>
  );
}

export default App;

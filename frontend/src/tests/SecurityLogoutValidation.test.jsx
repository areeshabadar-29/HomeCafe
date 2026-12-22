import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import { clearPrivateUserStorage } from '../utils/storageCleanup';
import RegisterPage from '../pages/RegisterPage.jsx';
import ProtectedRoute from '../components/common/ProtectedRoute.jsx';

const mockRegister = vi.fn();
let mockAuthState = {
  user: null,
  isAuthenticated: false,
  initializing: false,
  register: mockRegister,
};

vi.mock('../hooks/useAuth', () => ({
  default: () => mockAuthState,
}));

describe('Frontend Security: Logout Storage Cleanup, Form Validation & 403 Role Guard', () => {
  beforeEach(() => {
    mockRegister.mockReset();
    mockAuthState = {
      user: null,
      isAuthenticated: false,
      initializing: false,
      register: mockRegister,
    };
  });

  it('clears private cached cart, saved tiffins, and drafts on logout while keeping theme and language', () => {
    localStorage.setItem('homecafe_cart', '{"cafeId":"1","items":[1]}');
    localStorage.setItem('homecafe_saved_tiffins', '[{"cafeId":"2"}]');
    localStorage.setItem('hc_draft_new_dish', '{"name":"Biryani"}');
    localStorage.setItem('hc_draft_create_cafe', '{"step":2}');
    localStorage.setItem('hc_theme', 'dark');
    localStorage.setItem('hc_lang', 'ur');

    clearPrivateUserStorage();

    expect(localStorage.getItem('homecafe_cart')).toBeNull();
    expect(localStorage.getItem('homecafe_saved_tiffins')).toBeNull();
    expect(localStorage.getItem('hc_draft_new_dish')).toBeNull();
    expect(localStorage.getItem('hc_draft_create_cafe')).toBeNull();
    expect(localStorage.getItem('hc_theme')).toBe('dark');
    expect(localStorage.getItem('hc_lang')).toBe('ur');
  });

  it('enforces HTML5 min/max/pattern constraints and rejects invalid phone & short password on RegisterPage', async () => {
    const user = userEvent.setup();
    render(
      <LanguageProvider>
        <MemoryRouter initialEntries={['/register']}>
          <RegisterPage />
        </MemoryRouter>
      </LanguageProvider>
    );

    const passwordInput = screen.getByLabelText(/password/i);
    const phoneInput = screen.getByLabelText(/phone/i);
    expect(passwordInput).toHaveAttribute('minlength', '8');
    expect(passwordInput).toHaveAttribute('maxlength', '72');
    expect(phoneInput).toHaveAttribute('type', 'tel');
    expect(phoneInput).toHaveAttribute('pattern');

    await user.type(screen.getByLabelText(/name/i), 'Areesha');
    await user.type(screen.getByLabelText(/email/i), 'areesha@homecafe.local');
    await user.type(passwordInput, '12345');
    await user.type(phoneInput, 'not-a-phone!!!');
    await user.click(screen.getByRole('button', { name: /create|sign up|register/i }));

    const alerts = await screen.findAllByRole('alert');
    expect(alerts.length).toBeGreaterThanOrEqual(2);
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('renders a clean 403 Access Restricted screen when a CUSTOMER opens a role-restricted route', () => {
    mockAuthState = {
      user: { id: 'u-1', name: 'Hira', role: 'CUSTOMER' },
      isAuthenticated: true,
      initializing: false,
      register: mockRegister,
    };

    render(
      <MemoryRouter initialEntries={['/driver']}>
        <Routes>
          <Route
            path="/driver"
            element={
              <ProtectedRoute roles={['DRIVER']}>
                <div>Secret Driver Dashboard</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/403 · Access Restricted/i)).toBeInTheDocument();
    expect(screen.queryByText('Secret Driver Dashboard')).not.toBeInTheDocument();
  });
});

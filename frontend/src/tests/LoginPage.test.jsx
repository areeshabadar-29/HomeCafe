import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import LoginPage from '../pages/LoginPage.jsx';

const mockLogin = vi.fn();

vi.mock('../hooks/useAuth', () => ({
  default: () => ({
    login: mockLogin,
    user: null,
    isAuthenticated: false,
  }),
}));

function renderLogin() {
  return render(
    <LanguageProvider>
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/browse" element={<div>Browse Kitchens Page</div>} />
          <Route path="/owner/orders" element={<div>Owner Orders Page</div>} />
          <Route path="/forgot-password" element={<div>Forgot Password Page</div>} />
        </Routes>
      </MemoryRouter>
    </LanguageProvider>
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    mockLogin.mockReset();
  });

  it('shows inline validation error for an invalid email without calling login API', async () => {
    const user = userEvent.setup();
    renderLogin();

    const emailInput = screen.getByLabelText(/email/i);
    const passwordInput = screen.getByLabelText(/password/i);
    await user.type(emailInput, 'not-an-email');
    await user.type(passwordInput, 'HomeCafeDemo!2026');
    await user.click(screen.getByRole('button', { name: /sign in|log in/i }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('exposes a Forgot Password link navigating to /forgot-password', async () => {
    const user = userEvent.setup();
    renderLogin();

    const forgotLink = screen.getByRole('link', { name: /forgot password/i });
    expect(forgotLink).toHaveAttribute('href', '/forgot-password');

    await user.click(forgotLink);
    expect(await screen.findByText('Forgot Password Page')).toBeInTheDocument();
  });

  it('submits valid credentials and redirects customer to /browse', async () => {
    const user = userEvent.setup();
    mockLogin.mockResolvedValue({
      id: 'cust-1',
      name: 'Hira',
      email: 'hira@homecafe.local',
      role: 'CUSTOMER',
    });

    renderLogin();

    await user.type(screen.getByLabelText(/email/i), 'hira@homecafe.local');
    await user.type(screen.getByLabelText(/password/i), 'HomeCafeDemo!2026');
    await user.click(screen.getByRole('button', { name: /sign in|log in/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: 'hira@homecafe.local',
        password: 'HomeCafeDemo!2026',
      });
    });

    expect(await screen.findByText('Browse Kitchens Page')).toBeInTheDocument();
  });
});

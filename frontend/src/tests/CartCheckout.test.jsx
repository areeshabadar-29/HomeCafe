import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import { UndoSnackbarProvider } from '../context/UndoSnackbarContext.jsx';
import { CartProvider } from '../context/CartContext.jsx';
import { getLocalDateKey } from '../utils/storefront';
import CartPage from '../pages/CartPage.jsx';

const mockCreateOrder = vi.fn();
const mockGetCafeProfile = vi.fn();
const mockListAddresses = vi.fn();

vi.mock('../hooks/useAuth', () => ({
  default: () => ({
    user: {
      id: 'cust-1',
      name: 'Hira Customer',
      role: 'CUSTOMER',
      defaultPaymentMethod: 'CASH_ON_DELIVERY',
    },
    isAuthenticated: true,
    updatePreferences: vi.fn(),
  }),
}));

vi.mock('../hooks/useLocationPrefs', () => ({
  default: () => ({
    location: { label: 'Gulberg, Lahore', lat: 31.5102, lng: 74.3441 },
  }),
}));

vi.mock('../api/order.api', () => ({
  default: {
    createOrder: (...args) => mockCreateOrder(...args),
  },
}));

vi.mock('../api/discovery.api', () => ({
  default: {
    getCafeProfile: (...args) => mockGetCafeProfile(...args),
  },
}));

vi.mock('../api/address.api', () => ({
  default: {
    listAddresses: (...args) => mockListAddresses(...args),
  },
}));

function seedCartStorage() {
  localStorage.setItem(
    'homecafe_cart',
    JSON.stringify({
      cafeId: 'cafe-sana',
      cafeName: "Sana's Home Kitchen",
      cafeSlug: 'sanas-kitchen',
      scheduledDate: getLocalDateKey(),
      items: [
        {
          itemKey: 'food-1::base',
          foodId: 'food-1',
          name: 'Chicken Biryani',
          price: 450,
          basePrice: 450,
          quantity: 2,
          maxQuantity: 10,
        },
      ],
    })
  );
}

function renderCartPage() {
  return render(
    <LanguageProvider>
      <UndoSnackbarProvider>
        <CartProvider>
          <MemoryRouter initialEntries={['/cart']}>
            <Routes>
              <Route path="/cart" element={<CartPage />} />
              <Route path="/orders/:id" element={<div>Order Confirmation Page</div>} />
            </Routes>
          </MemoryRouter>
        </CartProvider>
      </UndoSnackbarProvider>
    </LanguageProvider>
  );
}

describe('CartPage & Checkout flow', () => {
  beforeEach(() => {
    mockCreateOrder.mockReset();
    mockGetCafeProfile.mockReset();
    mockListAddresses.mockReset();

    mockGetCafeProfile.mockResolvedValue({
      cafe: {
        id: 'cafe-sana',
        name: "Sana's Home Kitchen",
        slug: 'sanas-kitchen',
        supportsPickup: true,
        supportsDelivery: true,
        defaultDeliveryFee: 120,
        openingTime: '09:00',
        closingTime: '23:30',
        activePromotions: [],
      },
    });
    mockListAddresses.mockResolvedValue([
      {
        id: 'addr-1',
        label: 'HOME',
        addressText: 'House 12, Gulberg III, Lahore',
        lat: 31.5102,
        lng: 74.3441,
        isDefault: true,
      },
    ]);
  });

  it('shows empty cart state when no items exist', () => {
    renderCartPage();
    expect(screen.getByRole('link', { name: /browse|kitchen/i })).toBeInTheDocument();
  });

  it('renders cart item, lets user switch to JazzCash sandbox payment, and places order', async () => {
    const user = userEvent.setup();
    seedCartStorage();
    mockCreateOrder.mockResolvedValue({ id: 'order-999', orderNumber: 109 });

    renderCartPage();

    expect(await screen.findByText('Chicken Biryani')).toBeInTheDocument();
    expect(screen.getAllByText(/900/).length).toBeGreaterThan(0);

    // Select JazzCash sandbox payment option
    const jazzCashBtn = screen.getByRole('button', { name: /jazzcash/i });
    await user.click(jazzCashBtn);
    expect(jazzCashBtn).toHaveAttribute('aria-pressed', 'true');

    // Select an occasion tag
    const hostelTag = screen.getByRole('button', { name: /hostel group/i });
    await user.click(hostelTag);

    // Submit checkout
    const placeBtn = screen.getByRole('button', { name: /place order/i });
    await user.click(placeBtn);

    await waitFor(() => {
      expect(mockCreateOrder).toHaveBeenCalledTimes(1);
    });

    const submittedPayload = mockCreateOrder.mock.calls[0][0];
    expect(submittedPayload.cafeId).toBe('cafe-sana');
    expect(submittedPayload.paymentMethod).toBe('JAZZCASH');
    expect(submittedPayload.items).toEqual([
      { foodId: 'food-1', quantity: 2, customizations: undefined },
    ]);

    expect(await screen.findByText('Order Confirmation Page')).toBeInTheDocument();
  });
});

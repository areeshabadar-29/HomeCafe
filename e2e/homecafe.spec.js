/**
 * End-to-end browser test covering:
 * 1. New customer registers an account
 * 2. Customer browses Sana's Kitchen, adds a dish to the tiffin cart, and places a COD order
 * 3. Kitchen owner logs in and accepts the newly placed order on the live Order Board
 */

const { test, expect } = require('@playwright/test');

test.describe('HomeCafe E2E: Register -> Order -> Owner Accept', () => {
  test('customer registers, places an order, and kitchen owner accepts it', async ({
    browser,
  }) => {
    const uniqueEmail = `e2e-student-${Date.now()}@homecafe.local`;

    // --- 1. Customer registers & orders ---
    const customerContext = await browser.newContext();
    const customerPage = await customerContext.newPage();

    await customerPage.goto('/register');
    await customerPage.getByLabel(/full name|name/i).first().fill('E2E Student');
    await customerPage.getByLabel(/email/i).fill(uniqueEmail);
    await customerPage.getByLabel(/password/i).first().fill('StudentPass!2026');
    await customerPage.getByRole('button', { name: /create account|register|sign up/i }).click();

    await expect(customerPage).toHaveURL(/\/(browse)?$/);

    // Open seeded Sana's Kitchen storefront
    await customerPage.goto('/cafe/sanas-kitchen');
    await expect(customerPage.getByRole('heading', { name: /sana/i }).first()).toBeVisible();

    // Add first available dish to cart
    const addButton = customerPage
      .getByRole('button', { name: /add to tiffin|add to cart|\+ add/i })
      .first();
    await addButton.click();

    // Go to Cart and place a Pickup Cash-on-Delivery order
    await customerPage.goto('/cart');
    const pickupOption = customerPage.getByRole('button', { name: /pickup/i }).first();
    if (await pickupOption.isVisible().catch(() => false)) {
      await pickupOption.click();
    }
    await customerPage.getByRole('button', { name: /place order/i }).click();

    // Verify customer lands on the live order detail tracker
    await expect(customerPage).toHaveURL(/\/orders\/.+/);
    await expect(customerPage.getByText(/placed/i).first()).toBeVisible();

    // --- 2. Kitchen Owner logs in and accepts the order ---
    const ownerContext = await browser.newContext();
    const ownerPage = await ownerContext.newPage();

    await ownerPage.goto('/login');
    await ownerPage.getByLabel(/email/i).fill('sana@homecafe.local');
    await ownerPage.getByLabel(/password/i).fill('HomeCafeDemo!2026');
    await ownerPage.getByRole('button', { name: /sign in|log in/i }).click();

    await expect(ownerPage).toHaveURL(/\/owner\/orders/);

    // Accept the newest incoming order
    const acceptBtn = ownerPage.getByRole('button', { name: /^accept/i }).first();
    await expect(acceptBtn).toBeVisible();
    await acceptBtn.click();

    // Verify customer tracker updates to Accepted
    await customerPage.reload();
    await expect(customerPage.getByText(/accepted/i).first()).toBeVisible();

    await customerContext.close();
    await ownerContext.close();
  });
});

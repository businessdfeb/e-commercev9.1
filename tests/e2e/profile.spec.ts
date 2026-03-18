import { expect, test, type Page } from '@playwright/test';

async function resetClientState(page: Page) {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}

async function registerStorefrontCustomer(page: Page, uniqueSuffix: string) {
  const name = `Playwright Customer ${uniqueSuffix}`;
  const email = `pw-customer-${uniqueSuffix}@test.com`;
  const registrationResponse = await page.request.post('/api/register', {
    data: {
      email,
      password: 'pass1234',
      name,
      phone: '02055550123',
    },
  });

  if (!registrationResponse.ok()) {
    throw new Error(`Unable to register storefront customer: ${registrationResponse.status()}`);
  }

  const payload = await registrationResponse.json();
  await page.goto('/');
  await page.evaluate(({ token, user }) => {
    localStorage.setItem('prostore_token', token);
    localStorage.setItem('prostore_user', JSON.stringify(user));
  }, { token: payload.token, user: payload.user });
  await page.reload();
  await expect(page.getByText(name).first()).toBeVisible();
  return { email, name };
}

test.beforeEach(async ({ page }) => {
  await resetClientState(page);
});

test('customer account persists wishlist and addresses across reloads', async ({ page }) => {
  const uniqueSuffix = Date.now().toString().slice(-6);
  const { name } = await registerStorefrontCustomer(page, uniqueSuffix);

  const productsResponse = await page.request.get('/api/products');
  const productsPayload = await productsResponse.json();
  const productList = Array.isArray(productsPayload)
    ? productsPayload
    : (productsPayload?.results || []);
  const selectedProduct = productList.find((item: any) => (item.stock ?? 0) > 0);
  if (!selectedProduct) {
    throw new Error('No in-stock product available for customer profile smoke test.');
  }
  const productName = selectedProduct.name || selectedProduct.sku || selectedProduct.id;

  const productGridHeading = page.getByRole('heading', { name: productName }).first();
  await expect(productGridHeading).toBeVisible();
  await productGridHeading.click();

  const addToCartButton = page.getByRole('button', { name: 'เพิ่มลงตะกร้า' });
  const wishlistButton = addToCartButton.locator('xpath=following-sibling::button');
  const addWishlistResponse = page.waitForResponse((response) => response.url().includes('/api/me') && response.request().method() === 'PATCH');
  await wishlistButton.click();
  const addWishlistResult = await addWishlistResponse;
  expect(addWishlistResult.status()).toBe(200);

  await page.getByRole('button', { name: 'Account' }).click();
  await expect(page.getByText(name).first()).toBeVisible();
  await page.getByRole('button', { name: 'รายการที่ชอบ' }).click();
  const wishlistHeading = page.getByRole('heading', { name: productName }).first();
  await expect(wishlistHeading).toBeVisible();

  await page.getByRole('button', { name: 'ที่อยู่จัดส่ง' }).click();
  await page.getByRole('button', { name: /เพิ่มที่อยู่ใหม่/i }).click();

  const addressForm = page.locator('form').last();
  await addressForm.locator('input').nth(0).fill('Playwright');
  await addressForm.locator('input').nth(1).fill('Customer');
  await addressForm.locator('input').nth(2).fill('456 Profile Street');
  await addressForm.locator('input').nth(3).fill('Unit 9');
  await addressForm.locator('input').nth(4).fill('Vientiane');
  await addressForm.locator('input').nth(5).fill('Chanthabuly');
  await addressForm.locator('input').nth(6).fill('01000');
  await addressForm.locator('select').selectOption('LA');
  await addressForm.getByLabel('Default shipping').check();
  await addressForm.getByLabel('Default billing').check();
  await addressForm.getByRole('button', { name: 'บันทึกที่อยู่' }).click();

  await expect(page.getByText('456 Profile Street')).toBeVisible();
  await expect(page.getByText('ค่าเริ่มต้นจัดส่ง')).toBeVisible();
  await expect(page.getByText('ค่าเริ่มต้นใบกำกับภาษี')).toBeVisible();

  await page.reload();
  await expect(page.getByText(name).first()).toBeVisible();
  await page.getByRole('button', { name: 'Account' }).click();
  await page.getByRole('button', { name: 'ที่อยู่จัดส่ง' }).click();
  await expect(page.getByText('456 Profile Street')).toBeVisible();
  await expect(page.getByText('Chanthabuly')).toBeVisible();

  await page.getByRole('button', { name: 'รายการที่ชอบ' }).click();
  const persistedWishlistHeading = page.getByRole('heading', { name: productName }).first();
  await expect(persistedWishlistHeading).toBeVisible();
  const removeWishlistButton = persistedWishlistHeading.locator('xpath=ancestor::div[1]/div/button');
  const removeWishlistResponse = page.waitForResponse((response) => response.url().includes('/api/me') && response.request().method() === 'PATCH');
  await removeWishlistButton.click();
  const removeWishlistResult = await removeWishlistResponse;
  expect(removeWishlistResult.status()).toBe(200);
  await expect(page.getByRole('heading', { name: productName })).toHaveCount(0);
});

import { expect, test, type Page } from '@playwright/test';

async function resetClientState(page: Page) {
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}

async function registerStorefrontCustomer(page: Page, uniqueSuffix: string) {
  const email = `pw-customer-${uniqueSuffix}@test.com`;

  await page.goto('/');
  await page.getByRole('button', { name: 'Account' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to your account' })).toBeVisible();
  await page.getByRole('button', { name: 'register for free' }).click();
  await expect(page.getByPlaceholder('John Doe')).toBeVisible();

  await page.getByPlaceholder('John Doe').fill(`Playwright Customer ${uniqueSuffix}`);
  await page.getByPlaceholder('081-234-5678').fill('02055550123');
  await page.getByPlaceholder('you@example.com').fill(email);
  await page.getByPlaceholder('••••••••').fill('pass1234');
  await page.getByRole('button', { name: /Create account/i }).click();

  const authModal = page.locator('div.fixed.inset-0.z-50').first();
  if (await authModal.isVisible()) {
    await authModal.locator('button').first().click();
  }

  await expect(page.getByRole('heading', { name: /Summer Sale 2026/i }).first()).toBeVisible();
  return email;
}

test.beforeEach(async ({ page }) => {
  await resetClientState(page);
});

test('customer account persists wishlist and addresses across reloads', async ({ page }) => {
  const uniqueSuffix = Date.now().toString().slice(-6);
  await registerStorefrontCustomer(page, uniqueSuffix);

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

  const wishlistButton = page.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).locator('xpath=following-sibling::button');
  await wishlistButton.click();

  await page.getByRole('button', { name: 'Account' }).click();
  await page.getByRole('button', { name: 'รายการที่ชอบ' }).click();
  await expect(page.getByText(productName).first()).toBeVisible();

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
  await page.getByRole('button', { name: 'Account' }).click();
  await page.getByRole('button', { name: 'ที่อยู่จัดส่ง' }).click();
  await expect(page.getByText('456 Profile Street')).toBeVisible();
  await expect(page.getByText('Chanthabuly')).toBeVisible();

  await page.getByRole('button', { name: 'รายการที่ชอบ' }).click();
  await expect(page.getByText(productName).first()).toBeVisible();
  await page.locator('button.text-rose-500').first().click();
  await expect(page.getByText('ยังไม่มีรายการที่ชอบ')).toBeVisible();
});




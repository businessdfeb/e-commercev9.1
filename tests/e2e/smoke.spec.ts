import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const ADMIN_EMAIL = process.env.PLAYWRIGHT_ADMIN_EMAIL || 'smoke_admin@test.com';
const ADMIN_PASSWORD = process.env.PLAYWRIGHT_ADMIN_PASSWORD || 'pass1234';
const STAFF_EMAIL = process.env.PLAYWRIGHT_STAFF_EMAIL || 'smoke_staff@test.com';
const STAFF_PASSWORD = process.env.PLAYWRIGHT_STAFF_PASSWORD || 'pass1234';
const COUPON_CODE = process.env.PLAYWRIGHT_COUPON_CODE || 'SMOKE25';
const SMOKE_PRODUCT_NAME = process.env.PLAYWRIGHT_PRODUCT_NAME || 'Smoke Checkout Product';
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const SETTINGS_IMPORT_FIXTURE = path.resolve(currentDir, '../../test-fixtures/settings-import-smoke.json');
const SLIDES_IMPORT_FIXTURE = path.resolve(currentDir, '../../test-fixtures/slides-import-smoke.json');
const NEWS_IMPORT_FIXTURE = path.resolve(currentDir, '../../test-fixtures/news-import-smoke.json');

async function resetClientState(page: Page) {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}

async function openAdminAuth(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const adminConsoleButton = page.getByRole('button', { name: 'Admin Console' });
  await expect(adminConsoleButton).toBeVisible();
  await adminConsoleButton.click();
  await expect(page.getByRole('heading', { name: 'Sign in to your account' })).toBeVisible();
}

async function loginFromAdminAuth(page: Page, email: string, password: string) {
  await page.getByRole('textbox', { name: 'you@example.com' }).fill(email);
  await page.getByRole('textbox', { name: '••••••••' }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

async function loginAsAdmin(page: Page) {
  await openAdminAuth(page);
  await loginFromAdminAuth(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page.getByRole('heading', { name: 'Dashboard' }).first()).toBeVisible();
}

async function loginAsStaff(page: Page) {
  await openAdminAuth(page);
  await loginFromAdminAuth(page, STAFF_EMAIL, STAFF_PASSWORD);
  await expect(page.getByRole('heading', { name: 'Dashboard' }).first()).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await resetClientState(page);
});

test('guest can complete checkout with coupon and track the order', async ({ page }) => {
  await page.goto('/');

  const productsResponse = await page.request.get('/api/products');
  const productsPayload = await productsResponse.json();
  const productList = Array.isArray(productsPayload)
    ? productsPayload
    : (productsPayload?.results || []);
  const selectedProduct = productList.find((item: any) => (!item.variants || item.variants.length === 0) && (item.stock ?? 0) > 0)
    || productList.find((item: any) => (item.stock ?? 0) > 0);
  if (!selectedProduct) {
    throw new Error('No in-stock product available for guest checkout test.');
  }
  const productName = selectedProduct.name || selectedProduct.sku || selectedProduct.id;

  const productGridHeading = page.getByRole('heading', { name: productName }).first();
  await expect(productGridHeading).toBeVisible();
  await productGridHeading.click();

  const addToCartButton = page.getByRole('button', { name: 'เพิ่มลงตะกร้า' });
  if (await addToCartButton.isDisabled()) {
    const variantSection = page.getByText('Select Variant:').locator('..');
    const enabledVariant = variantSection.locator('button:not([disabled])').first();
    if (await enabledVariant.count()) {
      await enabledVariant.click();
    }
  }
  await expect(addToCartButton).toBeEnabled();
  await addToCartButton.click();

  const cartDrawer = page.locator('div').filter({ has: page.getByRole('heading', { name: /shopping cart/i }) }).first();
  await expect(cartDrawer).toBeVisible();
  await expect(cartDrawer.getByText(productName).first()).toBeVisible();
  await page.getByRole('button', { name: /checkout|sign in to checkout/i }).click();

  await expect(page.getByRole('heading', { name: 'Guest Checkout' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Enter your full name' }).fill('Playwright Smoke');
  await page.getByRole('textbox', { name: '020 xxxx xxxx' }).fill('02055550000');
  await page.getByRole('textbox', { name: 'email@example.com (Optional)' }).fill(`pw-smoke-${Date.now()}@test.com`);
  await page.getByRole('textbox', { name: 'First name' }).fill('Playwright');
  await page.getByRole('textbox', { name: 'Last name' }).fill('Smoke');
  await page.getByRole('textbox', { name: 'Street address' }).fill('123 Smoke Street');
  await page.getByRole('textbox', { name: 'City' }).fill('Vientiane');
  await page.getByRole('textbox', { name: 'State' }).fill('Vientiane');
  await page.getByRole('textbox', { name: 'ZIP code' }).fill('10000');

  await page.getByRole('button', { name: /store pickup/i }).click();
  await page.getByRole('textbox', { name: 'Enter code' }).fill(COUPON_CODE);
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText(`Coupon applied: ${COUPON_CODE}`)).toBeVisible();

  await page.getByRole('button', { name: 'ยืนยันการชำระเงิน' }).click();
  await expect(page.getByRole('heading', { name: 'สั่งซื้อสำเร็จ!' })).toBeVisible();

  const orderIdText = await page.locator('body').innerText();
  const orderIdMatch = orderIdText.match(/ORD-[A-Z0-9]+/);
  expect(orderIdMatch).not.toBeNull();
  const orderId = orderIdMatch![0];

  await page.getByRole('button', { name: 'ติดตามพัสดุ' }).click();
  await page.getByRole('textbox', { name: 'หมายเลขคำสั่งซื้อ (เช่น ORD-001)' }).fill(orderId);
  await page.getByRole('button', { name: 'ติดตาม' }).click();
  await expect(page.getByText(orderId)).toBeVisible();
});

test('guest sees a validation error for an invalid coupon code', async ({ page }) => {
  await page.goto('/');

  const productsResponse = await page.request.get('/api/products');
  const productsPayload = await productsResponse.json();
  const productList = Array.isArray(productsPayload)
    ? productsPayload
    : (productsPayload?.results || []);
  const selectedProduct = productList.find((item: any) => (!item.variants || item.variants.length === 0) && (item.stock ?? 0) > 0)
    || productList.find((item: any) => (item.stock ?? 0) > 0);
  if (!selectedProduct) {
    throw new Error('No in-stock product available for invalid coupon smoke test.');
  }
  const productName = selectedProduct.name || selectedProduct.sku || selectedProduct.id;

  await expect(page.getByRole('heading', { name: productName }).first()).toBeVisible();
  await page.getByRole('heading', { name: productName }).first().click();

  const addToCartButton = page.getByRole('button', { name: 'เพิ่มลงตะกร้า' });
  if (await addToCartButton.isDisabled()) {
    const enabledVariant = page.getByText('Select Variant:').locator('..').locator('button:not([disabled])').first();
    if (await enabledVariant.count()) {
      await enabledVariant.click();
    }
  }
  await expect(addToCartButton).toBeEnabled();
  await addToCartButton.click();
  await page.getByRole('button', { name: /checkout|sign in to checkout/i }).click();

  await expect(page.getByRole('heading', { name: 'Guest Checkout' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Enter code' }).fill('NOPE');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText(/Invalid or expired coupon/i)).toBeVisible();
  await expect(page.getByText(/Coupon applied:/i)).toHaveCount(0);
});

test('guest sees clear errors when tracking an unknown or unauthorized order', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /track/i }).click();
  await expect(page.getByRole('heading', { name: 'ติดตามสถานะคำสั่งซื้อ' })).toBeVisible();

  await page.getByRole('textbox', { name: 'หมายเลขคำสั่งซื้อ (เช่น ORD-001)' }).fill('ORD-NOT-FOUND');
  await page.getByRole('button', { name: 'ติดตาม' }).click();
  await expect(page.getByText('ไม่พบคำสั่งซื้อนี้ กรุณาตรวจสอบหมายเลขแล้วลองใหม่อีกครั้ง')).toBeVisible();

  const adminLoginResponse = await page.request.post('/api/login', {
    data: {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    },
  });
  const adminLoginPayload = await adminLoginResponse.json();
  if (!adminLoginResponse.ok || !adminLoginPayload?.token) {
    throw new Error('Unable to log in as admin for tracking access smoke test.');
  }

  const trackingProductsResponse = await page.request.get('/api/products');
  const trackingProductsPayload = await trackingProductsResponse.json();
  const trackingProductList = Array.isArray(trackingProductsPayload)
    ? trackingProductsPayload
    : (trackingProductsPayload?.results || []);
  const trackingProduct = trackingProductList.find((item: any) => (item.stock ?? 0) > 0);
  if (!trackingProduct) {
    throw new Error('No in-stock product available for tracking access smoke test.');
  }

  const orderResponse = await page.request.post('/api/orders', {
    headers: {
      Authorization: `Bearer ${adminLoginPayload.token}`,
      'Content-Type': 'application/json',
    },
    data: {
      customer_id: adminLoginPayload.user?.id,
      customer_name: adminLoginPayload.user?.name || 'Tracking Smoke',
      items: [
        {
          id: trackingProduct.id,
          name: trackingProduct.name,
          price: trackingProduct.price || 0,
          cost_price: trackingProduct.cost_price || 0,
          quantity: 1,
        },
      ],
      status: 'Pending',
      paymentMethod: 'Cash',
      shippingAddress: '123 Smoke Street',
      billingAddress: '123 Smoke Street',
      deliveryMethod: 'pickup',
      phone: '02055550000',
      email: `tracking-smoke-${Date.now()}@test.com`,
    },
  });
  expect(orderResponse.ok()).toBeTruthy();
  const createdOrder = await orderResponse.json();

  await page.getByRole('textbox', { name: 'หมายเลขคำสั่งซื้อ (เช่น ORD-001)' }).fill(createdOrder.id);
  await page.getByRole('textbox', { name: 'ใส่ access code หากติดตามจากอุปกรณ์อื่น' }).fill('WRONG-CODE');
  await page.getByRole('button', { name: 'ติดตาม' }).click();
  await expect(page.getByText('ໃສ່ tracking access code ໃຫ້ຖືກ ຫຼືໃຊ້ browser ເດີມທີ່ເຄີຍສັ່ງຊື້')).toBeVisible();
});

test('checkout shows a friendly stock error when inventory changes before payment', async ({ page }) => {
  const uniqueSuffix = Date.now().toString().slice(-6);
  const adminLoginResponse = await page.request.post('/api/login', {
    data: {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    },
  });
  const adminLoginPayload = await adminLoginResponse.json();
  if (!adminLoginResponse.ok || !adminLoginPayload?.token) {
    throw new Error('Unable to log in as admin for stock error smoke test.');
  }

  const createProductResponse = await page.request.post('/api/products', {
    headers: {
      Authorization: `Bearer ${adminLoginPayload.token}`,
      'Content-Type': 'application/json',
    },
    data: {
      id: `PROD-STOCK-${uniqueSuffix}`,
      name: `Playwright Stock Edge ${uniqueSuffix}`,
      price: 1999,
      cost_price: 900,
      stock: 1,
      category: 'Electronics',
      barcode: `PW-STOCK-${uniqueSuffix}`,
      sku: `STOCK-${uniqueSuffix}`,
      featured: 0,
    },
  });
  if (!createProductResponse.ok()) {
    throw new Error(`Unable to create stock smoke product: ${createProductResponse.status()} ${await createProductResponse.text()}`);
  }
  const createdProduct = await createProductResponse.json();
  const productName = createdProduct.name;

  await page.goto('/' );
  await expect(page.getByRole('heading', { name: productName }).first()).toBeVisible();
  await page.getByRole('heading', { name: productName }).first().click();
  await page.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).click();
  await page.getByRole('button', { name: /checkout|sign in to checkout/i }).click();

  await expect(page.getByRole('heading', { name: 'Guest Checkout' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Enter your full name' }).fill('Playwright Stock');
  await page.getByRole('textbox', { name: '020 xxxx xxxx' }).fill('02055550111');
  await page.getByRole('textbox', { name: 'email@example.com (Optional)' }).fill(`pw-stock-${uniqueSuffix}@test.com`);
  await page.getByRole('button', { name: /store pickup/i }).click();

  const stockPatchResponse = await page.request.patch(`/api/products/${createdProduct.id}`, {
    headers: {
      Authorization: `Bearer ${adminLoginPayload.token}`,
      'Content-Type': 'application/json',
    },
    data: {
      stock: 0,
    },
  });
  expect(stockPatchResponse.ok()).toBeTruthy();

  await page.getByRole('button', { name: 'ยืนยันการชำระเงิน' }).click();
  await expect(page.getByText(/Insufficient stock for product/i)).toBeVisible();

  const cleanupResponse = await page.request.delete(`/api/products/${createdProduct.id}`, {
    headers: {
      Authorization: `Bearer ${adminLoginPayload.token}`,
    },
  });
  expect(cleanupResponse.status()).toBe(204);
});
test('admin can create activity and see it in Activity Log', async ({ page }) => {
  await loginAsAdmin(page);

  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' }).first()).toBeVisible();

  const guestCheckoutCard = page.locator('div').filter({
    has: page.getByText('Enable Guest Checkout', { exact: true }),
  }).first();
  await guestCheckoutCard.locator('div.w-12.h-6').first().click();

  await page.getByRole('button', { name: 'Activity Log' }).click();
  await expect(page.getByRole('heading', { name: 'Activity Log' }).first()).toBeVisible();
  await expect(page.getByText(/Updated setting "/).first()).toBeVisible();
});

test('admin can export import and reset settings', async ({ page }) => {
  await loginAsAdmin(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' }).first()).toBeVisible();

  const exportPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export settings' }).click();
  const exportDownload = await exportPromise;
  expect(exportDownload.suggestedFilename()).toMatch(/^prostore-settings-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(page.getByText('Settings exported.')).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles(SETTINGS_IMPORT_FIXTURE);
  await expect(page.getByText('Settings imported.')).toBeVisible();
  await expect(page.locator('input[value="Imported Smoke Store"]').first()).toBeVisible();

  await page.getByRole('button', { name: 'Reset to defaults' }).click();
  await expect(page.locator('input[value="ProStore Vientiane"]').first()).toBeVisible();
});

test('admin can export import and reset marketing content', async ({ page }) => {
  await loginAsAdmin(page);

  await page.getByRole('button', { name: 'Slide Show' }).click();
  await expect(page.getByRole('heading', { name: 'Slide Show' }).first()).toBeVisible();

  const slidesExportPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export slides' }).click();
  const slidesDownload = await slidesExportPromise;
  expect(slidesDownload.suggestedFilename()).toMatch(/^prostore-slides-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(page.getByText('Slides exported.')).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles(SLIDES_IMPORT_FIXTURE);
  await expect(page.getByText('Slides imported.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Playwright Promo Hero' })).toBeVisible();

  await page.getByRole('button', { name: 'Reset slides' }).click();
  await expect(page.getByText('Slideshow reset to defaults.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Playwright Promo Hero' })).toHaveCount(0);

  await page.getByRole('button', { name: 'News' }).click();
  await expect(page.getByRole('heading', { name: 'News' }).first()).toBeVisible();

  const newsExportPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export news' }).click();
  const newsDownload = await newsExportPromise;
  expect(newsDownload.suggestedFilename()).toMatch(/^prostore-news-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(page.getByText('News exported.')).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles(NEWS_IMPORT_FIXTURE);
  await expect(page.getByText('News imported.')).toBeVisible();
  await expect(page.getByText('Playwright imported news ticker')).toBeVisible();

  await page.getByRole('button', { name: 'Reset news' }).click();
  await expect(page.getByText('News ticker reset to defaults.')).toBeVisible();
  await expect(page.getByText('Playwright imported news ticker')).toHaveCount(0);
});

test('admin can manage coupons and delivery zones from the UI', async ({ page }) => {
  await loginAsAdmin(page);
  const uniqueSuffix = Date.now().toString().slice(-6);
  const couponCode = `PW${uniqueSuffix}`;
  const updatedCouponCode = `${couponCode}X`;
  const zoneName = `Playwright Zone ${uniqueSuffix}`;
  const updatedZoneName = `${zoneName} Updated`;

  await page.getByRole('button', { name: 'Coupons' }).click();
  await expect(page.getByRole('heading', { name: 'Coupons' }).first()).toBeVisible();
  await page.getByRole('button', { name: /Create Coupon/i }).click();

  const couponForm = page.locator('form').last();
  await couponForm.locator('input').nth(0).fill(couponCode);
  await couponForm.locator('select').first().selectOption('percentage');
  await couponForm.locator('input').nth(1).fill('15');
  await couponForm.locator('input').nth(2).fill('2030-12-31');
  await couponForm.getByRole('button', { name: 'Save' }).click();

  const createdCouponRow = page.locator('tr').filter({ hasText: couponCode }).first();
  await expect(createdCouponRow).toBeVisible();
  await createdCouponRow.locator('button').nth(0).click();

  const editCouponForm = page.locator('form').last();
  await editCouponForm.locator('input').nth(0).fill(updatedCouponCode);
  await editCouponForm.getByRole('button', { name: 'Save' }).click();
  const updatedCouponRow = page.locator('tr').filter({ hasText: updatedCouponCode }).first();
  await expect(updatedCouponRow).toBeVisible();

  page.once('dialog', async (dialog) => {
    await dialog.accept();
  });
  await updatedCouponRow.locator('button').nth(1).click();
  await expect(page.locator('tr').filter({ hasText: updatedCouponCode })).toHaveCount(0);

  await page.getByRole('button', { name: 'Delivery Zones' }).click();
  await expect(page.getByRole('heading', { name: 'Delivery Zones' }).first()).toBeVisible();
  await page.getByRole('button', { name: /Add Zone/i }).click();

  const zoneForm = page.locator('form').last();
  await zoneForm.locator('input').nth(0).fill(zoneName);
  await zoneForm.locator('input').nth(1).fill('25000');
  await zoneForm.locator('input').nth(2).fill('150000');
  await zoneForm.getByRole('button', { name: 'Save' }).click();

  const createdZoneRow = page.locator('tr').filter({ hasText: zoneName }).first();
  await expect(createdZoneRow).toBeVisible();
  await createdZoneRow.locator('button').nth(0).click();

  const editZoneForm = page.locator('form').last();
  await editZoneForm.locator('input').nth(0).fill(updatedZoneName);
  await editZoneForm.getByRole('button', { name: 'Save' }).click();
  const updatedZoneRow = page.locator('tr').filter({ hasText: updatedZoneName }).first();
  await expect(updatedZoneRow).toBeVisible();

  page.once('dialog', async (dialog) => {
    await dialog.accept();
  });
  await updatedZoneRow.locator('button').nth(1).click();
  await expect(page.locator('tr').filter({ hasText: updatedZoneName })).toHaveCount(0);
});

test('admin can manage raw materials from the inventory UI', async ({ page }) => {
  await loginAsAdmin(page);
  const uniqueSuffix = Date.now().toString().slice(-6);
  const materialName = `Playwright Material ${uniqueSuffix}`;
  const updatedMaterialName = `${materialName} Updated`;

  await page.locator('#nav-inventory').click();
  await expect(page.getByRole('heading', { name: /Inventory/i }).first()).toBeVisible();
  await page.locator('#inventory-tab-raw').click();

  await page.locator('#inventory-add-raw-material').click();
  const createMaterialForm = page.locator('form').last();
  await createMaterialForm.locator('input').nth(0).fill(materialName);
  await createMaterialForm.locator('input').nth(1).fill('kg');
  await createMaterialForm.locator('input').nth(2).fill('25');
  await createMaterialForm.locator('input').nth(3).fill('10');
  const createMaterialResponsePromise = page.waitForResponse((response) => response.url().includes('/api/inventory/raw-materials') && response.status() === 201);
  await createMaterialForm.getByRole('button', { name: 'Save' }).click();
  const createMaterialResponse = await createMaterialResponsePromise;
  const createdMaterial = await createMaterialResponse.json();

  const createdMaterialCard = page.locator(`#raw-material-card-${createdMaterial.id}`);
  await expect(createdMaterialCard).toBeVisible();
  await expect(createdMaterialCard.getByText(materialName, { exact: true })).toBeVisible();
  await createdMaterialCard.hover();
  await page.locator(`#raw-material-edit-${createdMaterial.id}`).click();

  const editMaterialForm = page.locator('form').last();
  await editMaterialForm.locator('input').nth(0).fill(updatedMaterialName);
  await editMaterialForm.locator('input').nth(2).fill('40');
  await editMaterialForm.locator('input').nth(3).fill('12');
  const updateMaterialResponse = page.waitForResponse((response) => response.url().includes(`/api/inventory/raw-materials/${createdMaterial.id}`) && response.status() === 200);
  await editMaterialForm.getByRole('button', { name: 'Save' }).click();
  await updateMaterialResponse;

  const updatedMaterialCard = page.locator(`#raw-material-card-${createdMaterial.id}`);
  await expect(updatedMaterialCard).toBeVisible();
  await expect(updatedMaterialCard.getByText(updatedMaterialName, { exact: true })).toBeVisible();
  await updatedMaterialCard.hover();

  page.once('dialog', async (dialog) => {
    await dialog.accept();
  });
  const deleteMaterialResponse = page.waitForResponse((response) => response.url().includes(`/api/inventory/raw-materials/${createdMaterial.id}`) && response.status() === 204);
  await page.locator(`#raw-material-delete-${createdMaterial.id}`).click();
  await deleteMaterialResponse;
  await expect(page.locator(`#raw-material-card-${createdMaterial.id}`)).toHaveCount(0);
});


test('admin can manage products and flash sales with audit trail', async ({ page }) => {
  await loginAsAdmin(page);
  const uniqueSuffix = Date.now().toString().slice(-6);
  const productName = `Playwright Product ${uniqueSuffix}`;
  const updatedProductName = `${productName} Updated`;

  await page.getByRole('button', { name: 'Products (PIM)' }).click();
  await expect(page.getByRole('heading', { name: /Products/i }).first()).toBeVisible();
  await page.getByRole('button', { name: /Add Product/i }).click();

  const productModal = page.locator('div').filter({ has: page.getByRole('heading', { name: /New Product/i }) }).first();
  const productNameField = productModal.getByText('Product Name', { exact: true }).locator('..').locator('input');
  const priceField = productModal.getByText('Price (฿)', { exact: true }).locator('..').locator('input');
  const costField = productModal.getByText('Cost (฿)', { exact: true }).locator('..').locator('input');
  const barcodeField = productModal.getByText('Barcode', { exact: true }).locator('..').locator('input');
  const stockField = productModal.getByText('Stock', { exact: true }).locator('..').locator('input');
  const skuField = productModal.getByText('SKU', { exact: true }).locator('..').locator('input');
  await productNameField.fill(productName);
  await priceField.fill('1999');
  await costField.fill('1200');
  await barcodeField.fill(`PW-${uniqueSuffix}`);
  await stockField.fill('25');
  await skuField.fill(`SKU-${uniqueSuffix}`);
  await productModal.getByRole('button', { name: /Save/i }).click();

  const createdProductRow = page.locator('tr').filter({ hasText: productName }).first();
  await expect(createdProductRow).toBeVisible();
  await createdProductRow.locator('button').nth(0).click();

  const editModal = page.locator('div').filter({ has: page.getByRole('heading', { name: /Edit Product/i }) }).first();
  const editNameField = editModal.getByText('Product Name', { exact: true }).locator('..').locator('input');
  const editPriceField = editModal.getByText('Price (฿)', { exact: true }).locator('..').locator('input');
  const editStockField = editModal.getByText('Stock', { exact: true }).locator('..').locator('input');
  await editNameField.fill(updatedProductName);
  await editPriceField.fill('2499');
  await editStockField.fill('30');
  await editModal.getByRole('button', { name: /Save/i }).click();

  const updatedProductRow = page.locator('tr').filter({ hasText: updatedProductName }).first();
  await expect(updatedProductRow).toBeVisible();

  await page.getByRole('button', { name: 'Flash Sales' }).click();
  await expect(page.getByRole('heading', { name: /Flash Sale/i }).first()).toBeVisible();
  await page.getByRole('button', { name: /Create Flash Sale/i }).click();

  const flashModal = page.locator('form').last();
  const productSelect = flashModal.locator('select').first();
  const selectedProduct = await productSelect.evaluate((select) => {
    const htmlSelect = select as HTMLSelectElement;
    const option = Array.from(htmlSelect.options).find((item) => item.value);
    if (!option) return null;
    return {
      value: option.value,
      label: (option.textContent || '').trim()
    };
  });
  if (!selectedProduct) {
    throw new Error('No products available for flash sale selection.');
  }
  await productSelect.selectOption(selectedProduct.value);
await flashModal.locator('input').nth(0).fill('1499');
  const startTime = new Date();
  const endTime = new Date(Date.now() + 60 * 60 * 1000);
  const toDateTimeLocal = (value: Date) => value.toISOString().slice(0, 16);
  await flashModal.locator('input').nth(1).fill(toDateTimeLocal(startTime));
  await flashModal.locator('input').nth(2).fill(toDateTimeLocal(endTime));
  const createFlashResponse = page.waitForResponse((response) => response.url().includes('/api/flash-sales') && response.status() === 201);
  await flashModal.getByRole('button', { name: /Save/i }).click();
  await createFlashResponse;

  const createdFlashCard = page.locator('#flash-sale-view').locator('div').filter({ has: page.getByRole('heading', { name: selectedProduct.label }) }).first();
  await expect(createdFlashCard).toBeVisible();
  await createdFlashCard.getByRole('button').first().click();

  const editFlashForm = page.locator('form').last();
  await expect(editFlashForm).toBeVisible();
  await editFlashForm.locator('input').nth(0).fill('1399');
  const updateFlashResponse = page.waitForResponse((response) => response.url().includes('/api/flash-sales/') && response.status() === 200);
  await editFlashForm.getByRole('button', { name: /Save/i }).click();
  await updateFlashResponse;

  page.once('dialog', async (dialog) => {
    await dialog.accept();
  });
  await createdFlashCard.locator('button').nth(1).click();

  await page.getByRole('button', { name: 'Products (PIM)' }).click();
  await expect(page.getByRole('heading', { name: /Products/i }).first()).toBeVisible();
  page.once('dialog', async (dialog) => {
    await dialog.accept();
  });
  const deleteRow = page.locator('tr').filter({ hasText: updatedProductName }).first();
  await deleteRow.locator('button').nth(1).click();
  await expect(page.locator('tr').filter({ hasText: updatedProductName })).toHaveCount(0);

  await page.getByRole('button', { name: 'Activity Log' }).click();
  await expect(page.getByRole('heading', { name: 'Activity Log' }).first()).toBeVisible();
  await page.locator('input[placeholder="Search"]').first().fill(updatedProductName);
  await expect(page.locator('p').filter({ hasText: updatedProductName }).first()).toBeVisible();
});


test('admin can manage staff accounts and see the audit trail', async ({ page }) => {
  await loginAsAdmin(page);
  const uniqueSuffix = Date.now().toString().slice(-6);
  const staffName = `Playwright Staff ${uniqueSuffix}`;
  const updatedStaffName = `${staffName} Updated`;
  const staffEmail = `pw-staff-${uniqueSuffix}@test.com`;

  await page.getByRole('button', { name: /Staff \(ພະນັກງານ\)/i }).click();
  await expect(page.getByRole('heading', { name: /Staff/i }).first()).toBeVisible();
  await page.getByRole('button', { name: /Add Staff/i }).click();

  const createStaffForm = page.locator('form').last();
  await createStaffForm.locator('input').nth(0).fill(staffName);
  await createStaffForm.locator('input').nth(1).fill(staffEmail);
  await createStaffForm.locator('input').nth(2).fill('pass1234');
  await createStaffForm.locator('select').nth(0).selectOption('staff');
  await createStaffForm.locator('input').nth(3).fill('02055551234');
  await createStaffForm.locator('input').nth(4).fill('25000');
  await createStaffForm.locator('input').nth(5).fill('QA Tester');
  await createStaffForm.locator('input').nth(6).fill('Operations');
  await createStaffForm.locator('select').nth(1).selectOption('Active');
  await createStaffForm.getByRole('button', { name: 'Save' }).click();

  const createdStaffRow = page.locator('tr').filter({ hasText: staffEmail }).first();
  await expect(createdStaffRow).toBeVisible();
  await createdStaffRow.locator('button').nth(0).click();

  const editStaffForm = page.locator('form').last();
  await editStaffForm.locator('input').nth(0).fill(updatedStaffName);
  await editStaffForm.locator('input').nth(3).fill('30000');
  await editStaffForm.locator('input').nth(5).fill('Customer Success');
  await editStaffForm.locator('select').nth(1).selectOption('Inactive');
  await editStaffForm.getByRole('button', { name: 'Save' }).click();

  const updatedStaffRow = page.locator('tr').filter({ hasText: staffEmail }).first();
  await expect(updatedStaffRow).toContainText(updatedStaffName);
  await expect(updatedStaffRow).toContainText('Customer Success');
  await expect(updatedStaffRow).toContainText('Inactive');

  page.once('dialog', async (dialog) => {
    await dialog.accept();
  });
  await updatedStaffRow.locator('button').nth(1).click();
  await expect(page.locator('tr').filter({ hasText: staffEmail })).toHaveCount(0);

  await page.getByRole('button', { name: 'Activity Log' }).click();
  await expect(page.getByRole('heading', { name: 'Activity Log' }).first()).toBeVisible();
  await page.locator('input[placeholder="Search"]').first().fill(staffEmail);
  await expect(page.locator('p').filter({ hasText: 'Staff account deleted' }).first()).toBeVisible();
  await expect(page.getByText(staffEmail).first()).toBeVisible();
});

test('staff can access console but cannot read admin-only activity logs', async ({ page }) => {
  const forbiddenAuditResponses: string[] = [];

  page.on('response', (response) => {
    if (response.url().includes('/api/audit-logs') && response.status() === 403) {
      forbiddenAuditResponses.push(response.url());
    }
  });

  await openAdminAuth(page);
  await loginFromAdminAuth(page, STAFF_EMAIL, STAFF_PASSWORD);

  await expect(page.getByRole('heading', { name: 'Dashboard' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Staff \(ພະນັກງານ\)/i })).toHaveCount(0);
  await expect(page.locator('#nav-activity-log')).toHaveCount(0);
  await expect(page.locator('#nav-crm')).toHaveCount(0);
  await expect(page.locator('#nav-settings')).toHaveCount(0);
  await expect(page.locator('#nav-integrations')).toHaveCount(0);
  await expect(page.locator('#nav-infrastructure')).toHaveCount(0);
  await expect(page.locator('#nav-translations')).toHaveCount(0);
  await expect(page.getByText('Activity logs are only available to admin accounts.')).toBeVisible();
  expect(forbiddenAuditResponses).toHaveLength(0);
});

test('staff cannot call admin-only coupon write APIs directly', async ({ page }) => {
  const loginResponse = await page.request.post('/api/login', {
    data: {
      email: STAFF_EMAIL,
      password: STAFF_PASSWORD,
    },
  });
  const loginPayload = await loginResponse.json();
  if (!loginResponse.ok || !loginPayload?.token) {
    throw new Error('Unable to log in as staff for admin API smoke test.');
  }

  const createCouponResponse = await page.request.post('/api/coupons', {
    headers: {
      Authorization: `Bearer ${loginPayload.token}`,
      'Content-Type': 'application/json',
    },
    data: {
      code: `STAFF${Date.now().toString().slice(-6)}`,
      type: 'percentage',
      value: 10,
      min_spend: 0,
      is_active: true,
    },
  });

  expect(createCouponResponse.status()).toBe(403);
  const payload = await createCouponResponse.json();
  expect(JSON.stringify(payload)).toMatch(/permission|perform this action/i);

  await loginAsStaff(page);
  await expect(page.getByRole('heading', { name: 'Dashboard' }).first()).toBeVisible();
});







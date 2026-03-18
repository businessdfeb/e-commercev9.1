import { expect, test, type Page } from '@playwright/test';

const ADMIN_EMAIL = process.env.PLAYWRIGHT_ADMIN_EMAIL || 'smoke_admin@test.com';
const ADMIN_PASSWORD = process.env.PLAYWRIGHT_ADMIN_PASSWORD || 'pass1234';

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

async function expectInventoryStock(page: Page, productName: string, expectedStock: number) {
  const inventoryNav = page.locator('#nav-inventory');
  await inventoryNav.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.getElementById('nav-inventory')?.click());
  await expect(page.locator('#inventory-view')).toBeVisible();
  const stockTab = page.locator('#inventory-view button').filter({ hasText: /stock levels/i }).first();
  if (await stockTab.count()) {
    await stockTab.click();
  }
  const stockRow = page.locator('#inventory-view tbody tr').filter({ hasText: productName }).first();
  await expect(stockRow).toBeVisible({ timeout: 20000 });
  await expect(stockRow).toContainText(String(expectedStock));
}

test.beforeEach(async ({ page }) => {
  await resetClientState(page);
});

test('admin can manage inventory batches from the UI', async ({ page }) => {
  await loginAsAdmin(page);
  const uniqueSuffix = Date.now().toString().slice(-6);
  const batchNumber = `PW-BATCH-${uniqueSuffix}`;
  const updatedBatchNumber = `${batchNumber}-UPD`;

  await page.locator('#nav-inventory').click();
  await expect(page.getByRole('heading', { name: /Inventory/i }).first()).toBeVisible();
  await page.getByRole('button', { name: /^batches$/i }).click();

  await page.getByRole('button', { name: /Add Batch/i }).click();
  const batchForm = page.locator('form').last();
  const productSelect = batchForm.locator('select').first();
  const selectedProduct = await productSelect.evaluate((select) => {
    const htmlSelect = select as HTMLSelectElement;
    const option = Array.from(htmlSelect.options).find((item) => item.value);
    if (!option) return null;
    return option.value;
  });
  if (!selectedProduct) {
    throw new Error('No products available for batch selection.');
  }
  await productSelect.selectOption(selectedProduct);
  await batchForm.locator('input').nth(0).fill(batchNumber);
  await batchForm.locator('input').nth(1).fill('10');
  await batchForm.locator('input').nth(2).fill('2030-12-31');
  page.once('dialog', async (dialog) => {
    await dialog.accept();
  });
  const createBatchResponse = page.waitForResponse((response) => response.url().includes('/api/inventory/batches') && response.status() === 201);
  await batchForm.getByRole('button', { name: /Save/i }).click();
  await createBatchResponse;

  const createdBatchRow = page.locator('tr').filter({ hasText: batchNumber }).first();
  await expect(createdBatchRow).toBeVisible();
  await createdBatchRow.locator('button').nth(0).click();

  const editBatchForm = page.locator('form').last();
  await editBatchForm.locator('input').nth(0).fill(updatedBatchNumber);
  await editBatchForm.locator('input').nth(1).fill('15');
  page.once('dialog', async (dialog) => {
    await dialog.accept();
  });
  const updateBatchResponse = page.waitForResponse((response) => response.url().includes('/api/inventory/batches/') && response.status() === 200);
  await editBatchForm.getByRole('button', { name: /Save/i }).click();
  await updateBatchResponse;

  const updatedBatchRow = page.locator('tr').filter({ hasText: updatedBatchNumber }).first();
  await expect(updatedBatchRow).toBeVisible();

  const deleteBatchResponse = page.waitForResponse((response) => response.url().includes('/api/inventory/batches/') && response.status() === 204);
  await updatedBatchRow.locator('button').nth(1).click();
  await deleteBatchResponse;
  await expect(page.locator('tr').filter({ hasText: updatedBatchNumber })).toHaveCount(0);
});

test('admin can update order status in OMS', async ({ page }) => {
  const uniqueSuffix = Date.now().toString().slice(-6);
  const orderId = `ORD-OMS-${uniqueSuffix}`;
  const loginResponse = await page.request.post('/api/login', {
    data: {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    },
  });
  const loginPayload = await loginResponse.json();
  if (!loginResponse.ok || !loginPayload?.token) {
    throw new Error('Unable to log in as admin for OMS test.');
  }
  const adminUserId = loginPayload.user?.id;
  await page.addInitScript(({ token, user }) => {
    localStorage.setItem('prostore_token', token);
    localStorage.setItem('prostore_user', JSON.stringify(user));
  }, { token: loginPayload.token, user: loginPayload.user });

  const productsResponse = await page.request.get('/api/products');
  const productsPayload = await productsResponse.json();
  const productList = Array.isArray(productsPayload)
    ? productsPayload
    : (productsPayload?.results || []);
  const product = productList.find((item: any) => (item.stock ?? 0) > 0);
  if (!product) {
    throw new Error('No in-stock products available to create an OMS order.');
  }

  const createOrderResponse = await page.request.post('/api/orders', {
    headers: {
      Authorization: `Bearer ${loginPayload.token}`,
    },
    data: {
      id: orderId,
      customer_id: adminUserId,
      customer: loginPayload.user?.name || 'Playwright OMS',
      customer_name: loginPayload.user?.name || 'Playwright OMS',
      total: product.price || 0,
      status: 'Pending',
      deliveryMethod: 'pickup',
      phone: '02055550000',
      email: 'oms-playwright@test.com',
      items: [
        {
          id: product.id,
          name: product.name,
          price: product.price || 0,
          cost_price: product.cost_price || 0,
          quantity: 1,
        },
      ],
    },
  });
  if (!createOrderResponse.ok()) {
    throw new Error(`Unable to create OMS order: ${createOrderResponse.status()} ${await createOrderResponse.text()}`);
  }

  await page.goto('/');
  await page.getByRole('button', { name: 'Admin Console' }).click();
  await expect(page.locator('#admin-sidebar')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Dashboard' }).first()).toBeVisible();
  const omsNav = page.locator('#nav-oms');
  await omsNav.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.getElementById('nav-oms')?.click());
  await expect(page.locator('#oms-view')).toBeVisible();
  const refreshButton = page.getByRole('button', { name: /Refresh|Reload/i });
  if (await refreshButton.count()) {
    await refreshButton.first().click();
  }
  await expect(page.locator('#oms-order-list tbody tr').first()).toBeVisible({ timeout: 20000 });

  const searchInput = page.locator('#oms-search-input');
  await searchInput.fill(orderId);
  const orderRow = page.locator('tr').filter({ hasText: orderId }).first();
  await expect(orderRow).toBeVisible({ timeout: 20000 });
  await orderRow.click();

  const detailPanel = page.locator('#oms-order-detail');
  await expect(detailPanel.getByText(orderId)).toBeVisible();

  const confirmPaymentButton = detailPanel.getByRole('button', { name: /Confirm Payment|ยืนยัน|confirm/i });
  const confirmResponse = page.waitForResponse((response) => response.url().includes(`/api/orders/${orderId}`) && response.status() === 200);
  await confirmPaymentButton.click();
  await confirmResponse;

  const deliveredButton = detailPanel.getByRole('button', { name: /Mark Delivered|Delivered/i });
  const deliveredResponse = page.waitForResponse((response) => response.url().includes(`/api/orders/${orderId}`) && response.status() === 200);
  await deliveredButton.click();
  await deliveredResponse;
  await expect(detailPanel.locator('#oms-action-mark-delivered')).toBeDisabled();

  await page.getByRole('button', { name: 'Activity Log' }).click();
  await expect(page.getByRole('heading', { name: 'Activity Log' }).first()).toBeVisible();
  await page.locator('input[placeholder="Search"]').first().fill(orderId);
  await expect(page.locator('p').filter({ hasText: 'Updated order' }).first()).toBeVisible();
  await expect(page.getByText(orderId).first()).toBeVisible();
});

test('admin can cancel an OMS order and restored stock is reflected', async ({ page }) => {
  const uniqueSuffix = Date.now().toString().slice(-6);
  const orderId = `ORD-CANCEL-${uniqueSuffix}`;
  const loginResponse = await page.request.post('/api/login', {
    data: {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    },
  });
  const loginPayload = await loginResponse.json();
  if (!loginResponse.ok || !loginPayload?.token) {
    throw new Error('Unable to log in as admin for OMS cancel test.');
  }
  const adminUserId = loginPayload.user?.id;
  await page.addInitScript(({ token, user }) => {
    localStorage.setItem('prostore_token', token);
    localStorage.setItem('prostore_user', JSON.stringify(user));
  }, { token: loginPayload.token, user: loginPayload.user });

  const productsResponse = await page.request.get('/api/products');
  const productsPayload = await productsResponse.json();
  const productList = Array.isArray(productsPayload)
    ? productsPayload
    : (productsPayload?.results || []);
  const product = productList.find((item: any) => (item.stock ?? 0) >= 2);
  if (!product) {
    throw new Error('No product with enough stock available for OMS cancel test.');
  }
  const originalStock = Number(product.stock || 0);

  const createOrderResponse = await page.request.post('/api/orders', {
    headers: {
      Authorization: `Bearer ${loginPayload.token}`,
    },
    data: {
      id: orderId,
      customer_id: adminUserId,
      customer: loginPayload.user?.name || 'Playwright OMS Cancel',
      customer_name: loginPayload.user?.name || 'Playwright OMS Cancel',
      total: product.price || 0,
      status: 'Pending',
      deliveryMethod: 'pickup',
      phone: '02055550000',
      email: 'oms-cancel-playwright@test.com',
      items: [
        {
          id: product.id,
          name: product.name,
          price: product.price || 0,
          cost_price: product.cost_price || 0,
          quantity: 1,
        },
      ],
    },
  });
  if (!createOrderResponse.ok()) {
    throw new Error(`Unable to create OMS cancel order: ${createOrderResponse.status()} ${await createOrderResponse.text()}`);
  }

  await page.goto('/');
  await page.getByRole('button', { name: 'Admin Console' }).click();
  await expect(page.locator('#admin-sidebar')).toBeVisible();
  const omsNav = page.locator('#nav-oms');
  await omsNav.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.getElementById('nav-oms')?.click());
  await expect(page.locator('#oms-view')).toBeVisible();

  const refreshButton = page.getByRole('button', { name: /Refresh|Reload/i });
  if (await refreshButton.count()) {
    await refreshButton.first().click();
  }

  const searchInput = page.locator('#oms-search-input');
  await searchInput.fill(orderId);
  const orderRow = page.locator('tr').filter({ hasText: orderId }).first();
  await expect(orderRow).toBeVisible({ timeout: 20000 });
  await orderRow.click();

  const detailPanel = page.locator('#oms-order-detail');
  await expect(detailPanel.getByText(orderId)).toBeVisible();

  const cancelResponse = page.waitForResponse((response) => response.url().includes(`/api/orders/${orderId}`) && response.status() === 200);
  await detailPanel.locator('#oms-action-cancel').click();
  await cancelResponse;
  await expect(detailPanel.locator('#oms-action-cancel')).toBeDisabled();

  await expectInventoryStock(page, product.name, originalStock);

  await page.getByRole('button', { name: 'Activity Log' }).click();
  await expect(page.getByRole('heading', { name: 'Activity Log' }).first()).toBeVisible();
  await page.locator('input[placeholder="Search"]').first().fill(orderId);
  await expect(page.locator('p').filter({ hasText: 'Updated order' }).first()).toBeVisible();
  await expect(page.getByText(orderId).first()).toBeVisible();
});

test('admin can delete an OMS order and restored stock is reflected', async ({ page }) => {
  const uniqueSuffix = Date.now().toString().slice(-6);
  const orderId = `ORD-DELETE-${uniqueSuffix}`;
  const loginResponse = await page.request.post('/api/login', {
    data: {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    },
  });
  const loginPayload = await loginResponse.json();
  if (!loginResponse.ok || !loginPayload?.token) {
    throw new Error('Unable to log in as admin for OMS delete test.');
  }
  const adminUserId = loginPayload.user?.id;
  await page.addInitScript(({ token, user }) => {
    localStorage.setItem('prostore_token', token);
    localStorage.setItem('prostore_user', JSON.stringify(user));
  }, { token: loginPayload.token, user: loginPayload.user });

  const productsResponse = await page.request.get('/api/products');
  const productsPayload = await productsResponse.json();
  const productList = Array.isArray(productsPayload)
    ? productsPayload
    : (productsPayload?.results || []);
  const product = productList.find((item: any) => (item.stock ?? 0) >= 2);
  if (!product) {
    throw new Error('No product with enough stock available for OMS delete test.');
  }
  const originalStock = Number(product.stock || 0);

  const createOrderResponse = await page.request.post('/api/orders', {
    headers: {
      Authorization: `Bearer ${loginPayload.token}`,
    },
    data: {
      id: orderId,
      customer_id: adminUserId,
      customer: loginPayload.user?.name || 'Playwright OMS Delete',
      customer_name: loginPayload.user?.name || 'Playwright OMS Delete',
      total: product.price || 0,
      status: 'Pending',
      deliveryMethod: 'pickup',
      phone: '02055550000',
      email: 'oms-delete-playwright@test.com',
      items: [
        {
          id: product.id,
          name: product.name,
          price: product.price || 0,
          cost_price: product.cost_price || 0,
          quantity: 1,
        },
      ],
    },
  });
  if (!createOrderResponse.ok()) {
    throw new Error(`Unable to create OMS delete order: ${createOrderResponse.status()} ${await createOrderResponse.text()}`);
  }

  await page.goto('/');
  await page.getByRole('button', { name: 'Admin Console' }).click();
  await expect(page.locator('#admin-sidebar')).toBeVisible();
  const omsNav = page.locator('#nav-oms');
  await omsNav.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.getElementById('nav-oms')?.click());
  await expect(page.locator('#oms-view')).toBeVisible();

  const refreshButton = page.getByRole('button', { name: /Refresh|Reload/i });
  if (await refreshButton.count()) {
    await refreshButton.first().click();
  }

  const searchInput = page.locator('#oms-search-input');
  await searchInput.fill(orderId);
  const orderRow = page.locator('tr').filter({ hasText: orderId }).first();
  await expect(orderRow).toBeVisible({ timeout: 20000 });
  await orderRow.click();

  const detailPanel = page.locator('#oms-order-detail');
  await expect(detailPanel.getByText(orderId)).toBeVisible();

  page.on('dialog', async (dialog) => {
    await dialog.accept();
  });

  const deleteResponse = page.waitForResponse((response) => response.url().includes(`/api/orders/${orderId}`) && response.status() === 204);
  await detailPanel.locator('#oms-action-delete').click();
  await deleteResponse;
  await expect(page.locator('tr').filter({ hasText: orderId })).toHaveCount(0);

  await expectInventoryStock(page, product.name, originalStock);

  await page.getByRole('button', { name: 'Activity Log' }).click();
  await expect(page.getByRole('heading', { name: 'Activity Log' }).first()).toBeVisible();
  await page.locator('input[placeholder="Search"]').first().fill(orderId);
  await expect(page.locator('p').filter({ hasText: 'Deleted order' }).first()).toBeVisible();
  await expect(page.getByText(orderId).first()).toBeVisible();
});



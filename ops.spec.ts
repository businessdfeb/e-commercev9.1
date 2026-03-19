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

async function seedOfflineConflict(page: Page) {
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('prostore_offline_db', 2);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('products')) db.createObjectStore('products', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('customers')) db.createObjectStore('customers', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('orders_queue')) db.createObjectStore('orders_queue', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('orders_queue', 'readwrite');
        tx.objectStore('orders_queue').put({
          id: 'OFF-CONFLICT-001',
          timestamp: Date.now(),
          synced: false,
          status: 'conflict',
          attempts: 1,
          lastError: 'Serial number SERIAL-CONFLICT-001 is unavailable.',
          data: {
            id: 'OFF-CONFLICT-001',
            customer_name: 'Offline Customer',
            registerLabel: 'Register Offline',
            items: [
              {
                id: 'prod-serial-conflict',
                name: 'Serial Product',
                quantity: 1,
                price: 1000,
                serialNumbers: ['SERIAL-CONFLICT-001'],
              },
            ],
          },
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  });
}

async function seedResolvableOfflineConflict(page: Page) {
  const suffix = Date.now().toString();
  return page.evaluate(async ({ suffix }) => {
    const token = localStorage.getItem('prostore_token');
    if (!token) {
      throw new Error('Missing auth token for offline conflict fixture.');
    }

    const productId = `prod-serial-conflict-${suffix}`;
    const serialId = `sn-serial-conflict-${suffix}`;
    const validSerial = `SERIAL-VALID-${suffix}`;
    const invalidSerial = `SERIAL-MISSING-${suffix}`;
    const orderId = `OFF-CONFLICT-SUCCESS-${suffix}`;
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    };

    const productResponse = await fetch('/api/products', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        id: productId,
        name: `Resolvable Serial Product ${suffix}`,
        price: 1000,
        cost_price: 500,
        stock: 1,
        category: 'Electronics',
        requires_serial: true,
      }),
    });
    if (!productResponse.ok) {
      throw new Error(`Unable to create product fixture: ${await productResponse.text()}`);
    }

    const serialResponse = await fetch('/api/serials', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        id: serialId,
        number: validSerial,
        product: productId,
        status: 'Available',
      }),
    });
    if (!serialResponse.ok) {
      throw new Error(`Unable to create serial fixture: ${await serialResponse.text()}`);
    }

    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('prostore_offline_db', 2);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('products')) db.createObjectStore('products', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('customers')) db.createObjectStore('customers', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('orders_queue')) db.createObjectStore('orders_queue', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('orders_queue', 'readwrite');
        tx.objectStore('orders_queue').put({
          id: orderId,
          timestamp: Date.now(),
          synced: false,
          status: 'conflict',
          attempts: 1,
          lastError: `Serial number ${invalidSerial} is unavailable.`,
          data: {
            id: orderId,
            customer_id: 'guest',
            customer_name: 'Offline Customer',
            paymentMethod: 'Cash',
            deliveryMethod: 'pickup',
            shippingAddress: 'Store Pickup',
            note: 'POS Transaction',
            registerLabel: 'Register Offline',
            subtotal: 1000,
            tax: 0,
            taxRate: 0,
            discount: 0,
            total: 1000,
            cashTendered: 2000,
            changeDue: 0,
            items: [
              {
                id: productId,
                name: `Resolvable Serial Product ${suffix}`,
                quantity: 1,
                price: 1000,
                category: 'Electronics',
                serialNumbers: [invalidSerial],
              },
            ],
          },
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });

    return { orderId, productId, validSerial };
  }, { suffix });
}

async function seedConflictHistoryEntry(page: Page, payload?: { actionType?: 'retry' | 'cancel' | 'remap'; orderId?: string; notes?: string; actorSerial?: string }) {
  const suffix = Date.now().toString();
  const actionType = payload?.actionType || 'remap';
  const orderId = payload?.orderId || `OFF-HISTORY-${suffix}`;
  const actorSerial = payload?.actorSerial || `SERIAL-HISTORY-${suffix}`;
  await page.evaluate(async ({ actionType, orderId, actorSerial, notes }) => {
    const token = localStorage.getItem('prostore_token');
    const res = await fetch('/api/offline-conflicts/history', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        orderId,
        conflictId: orderId,
        actionType,
        registerLabel: 'Register Audit',
        serialNumbers: actionType === 'remap' ? [actorSerial] : [],
        notes: notes || 'Playwright seeded conflict history entry.',
      }),
    });
    if (!res.ok) {
      throw new Error(`Failed to seed conflict history: ${await res.text()}`);
    }
  }, { actionType, orderId, actorSerial, notes: payload?.notes || '' });

  return { orderId, actorSerial };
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

test('admin POS flow supports open shift, hold, resume, charge, and close shift', async ({ page }) => {
  await loginAsAdmin(page);

  const posNav = page.locator('#nav-pos');
  await posNav.scrollIntoViewIfNeeded();
  await posNav.click();
  const openShiftCashInput = page.locator('#pos-open-shift-cash-input');
  if (await openShiftCashInput.count()) {
    await expect(openShiftCashInput).toBeVisible({ timeout: 20000 });
    await openShiftCashInput.fill('5000');
    const openShiftResponse = page.waitForResponse((response) => response.url().includes('/api/shifts/open') && response.status() === 200);
    await page.locator('#pos-open-shift-btn').click();
    await openShiftResponse;
  } else {
    await expect(page.locator('#pos-open-close-shift-modal-btn')).toBeVisible({ timeout: 20000 });
  }

  const firstProductCard = page.locator('[data-testid="pos-product-card"]').filter({ hasNotText: /serial/i }).first();
  await expect(firstProductCard).toBeVisible({ timeout: 20000 });
  await firstProductCard.click();

  await expect(page.locator('#pos-hold-btn')).toBeVisible();
  await page.locator('#pos-hold-btn').scrollIntoViewIfNeeded();
  await page.evaluate(() => document.getElementById('pos-hold-btn')?.click());

  const heldFab = page.locator('#pos-held-orders-fab');
  await expect(heldFab).toBeVisible();
  await page.evaluate(() => document.getElementById('pos-held-orders-fab')?.click());
  await page.waitForSelector('[data-testid="pos-held-order-resume"]', { state: 'visible' });
  await page.evaluate(() => {
    const button = document.querySelector('[data-testid="pos-held-order-resume"]') as HTMLButtonElement | null;
    button?.click();
  });

  await page.locator('#pos-open-payment-btn').scrollIntoViewIfNeeded();
  await page.evaluate(() => document.getElementById('pos-open-payment-btn')?.click());
  await expect(page.locator('#pos-cash-tendered-input')).toBeVisible();
  await page.locator('#pos-cash-tendered-input').fill('999999999');
  await expect(page.locator('#pos-cash-charge-btn')).toBeEnabled({ timeout: 20000 });

  const createOrderResponse = page.waitForResponse((response) => response.url().includes('/api/orders') && response.status() === 201);
  await page.locator('#pos-cash-charge-btn').scrollIntoViewIfNeeded();
  await page.evaluate(() => document.getElementById('pos-cash-charge-btn')?.click());
  await createOrderResponse;
  const closePaymentButton = page.locator('#pos-close-payment-modal-btn');
  if (await closePaymentButton.count()) {
    await page.evaluate(() => document.getElementById('pos-close-payment-modal-btn')?.click());
  }

  await expect(page.locator('#pos-open-close-shift-modal-btn')).toBeVisible({ timeout: 20000 });
  await page.evaluate(() => document.getElementById('pos-open-close-shift-modal-btn')?.click());
  await expect(page.locator('#pos-close-shift-cash-input')).toBeVisible();
  await page.locator('#pos-close-shift-cash-input').fill('6000');
  const closeShiftResponse = page.waitForResponse((response) => response.url().includes('/api/shifts/close') && response.status() === 200);
  await page.locator('#pos-close-shift-btn').click();
  await closeShiftResponse;

  await expect(page.locator('#pos-open-shift-btn')).toBeVisible({ timeout: 20000 });
});

test('admin POS supports register switching for cashier-scoped shifts', async ({ page }) => {
  await loginAsAdmin(page);

  const posNav = page.locator('#nav-pos');
  await posNav.scrollIntoViewIfNeeded();
  await posNav.click();
  const registerInput = page.locator('#pos-register-label-input');
  await expect(registerInput).toBeVisible({ timeout: 20000 });
  const switchedShiftResponse = page.waitForResponse((response) => response.url().includes('/api/shifts/current?register=Register+QA'));
  await registerInput.fill('Register QA');
  await switchedShiftResponse;

  const openShiftCashInput = page.locator('#pos-open-shift-cash-input');
  const closeShiftButton = page.locator('#pos-open-close-shift-modal-btn');

  if (await openShiftCashInput.isVisible({ timeout: 2000 }).catch(() => false)) {
    await openShiftCashInput.fill('3000');
    const openShiftResponse = page.waitForResponse((response) => response.url().includes('/api/shifts/open') && response.status() === 200);
    await page.locator('#pos-open-shift-btn').click();
    await openShiftResponse;
  } else {
    await expect(closeShiftButton).toBeVisible({ timeout: 20000 });
  }

  await expect(page.locator('text=Register QA').first()).toBeVisible({ timeout: 20000 });
});

test('admin can review and cancel offline sync conflicts from POS', async ({ page }) => {
  await loginAsAdmin(page);
  await seedOfflineConflict(page);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Admin Console' }).click();

  const posNav = page.locator('#nav-pos');
  await posNav.scrollIntoViewIfNeeded();
  await posNav.click();

  const openShiftCashInput = page.locator('#pos-open-shift-cash-input');
  if (await openShiftCashInput.count()) {
    await openShiftCashInput.fill('2000');
    const openShiftResponse = page.waitForResponse((response) => response.url().includes('/api/shifts/open') && response.status() === 200);
    await page.locator('#pos-open-shift-btn').click();
    await openShiftResponse;
  }

  const conflictButton = page.locator('#pos-open-conflict-review-btn');
  await expect(conflictButton).toBeVisible({ timeout: 20000 });
  await conflictButton.click();
  await expect(page.locator('[data-testid="offline-conflict-row"]')).toBeVisible();
  await expect(page.locator('[data-testid="offline-conflict-serial-input"]')).toBeVisible();
  await page.locator('[data-testid="offline-conflict-serial-input"]').fill('SERIAL-REMAP-001');
  await page.locator('#pos-cancel-conflict-btn').scrollIntoViewIfNeeded();
  await page.evaluate(() => document.getElementById('pos-cancel-conflict-btn')?.click());
  await expect(page.locator('#pos-open-conflict-review-btn')).toHaveCount(0);
});

test('admin can remap serial conflicts and sync queued orders successfully', async ({ page }) => {
  await loginAsAdmin(page);
  const fixture = await seedResolvableOfflineConflict(page);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Admin Console' }).click();

  const posNav = page.locator('#nav-pos');
  await posNav.scrollIntoViewIfNeeded();
  await posNav.click();

  const openShiftCashInput = page.locator('#pos-open-shift-cash-input');
  if (await openShiftCashInput.count()) {
    await openShiftCashInput.fill('2000');
    const openShiftResponse = page.waitForResponse((response) => response.url().includes('/api/shifts/open') && response.status() === 200);
    await page.locator('#pos-open-shift-btn').click();
    await openShiftResponse;
  }

  const conflictButton = page.locator('#pos-open-conflict-review-btn');
  await expect(conflictButton).toBeVisible({ timeout: 20000 });
  await conflictButton.click();
  await expect(page.locator('[data-testid="offline-conflict-row"]')).toBeVisible();

  const orderSyncResponse = page.waitForResponse((response) =>
    response.url().includes('/api/orders') &&
    response.request().method() === 'POST' &&
    response.status() === 201
  );
  await page.locator('[data-testid="offline-conflict-serial-input"]').fill(fixture.validSerial);
  await page.locator('#pos-remap-conflict-btn').click();
  await orderSyncResponse;
  await expect(page.locator('#pos-open-conflict-review-btn')).toHaveCount(0);

  const syncedOrder = await page.evaluate(async ({ orderId }) => {
    const token = localStorage.getItem('prostore_token');
    const response = await fetch(`/api/orders/${orderId}`, {
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      throw new Error(`Unable to load synced order ${orderId}.`);
    }
    return response.json();
  }, { orderId: fixture.orderId });
  expect(syncedOrder.id).toBe(fixture.orderId);
  expect(syncedOrder.cash_tendered).toBe(2000);
  expect(syncedOrder.change_due).toBeCloseTo(2000 - syncedOrder.total, 2);

  const syncedProduct = await page.evaluate(async ({ productId }) => {
    const token = localStorage.getItem('prostore_token');
    const response = await fetch(`/api/products/${productId}`, {
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      throw new Error(`Unable to load synced product ${productId}.`);
    }
    return response.json();
  }, { productId: fixture.productId });
  expect(syncedProduct.stock).toBe(0);
});

test('admin can export manager shift reports', async ({ page }) => {
  await loginAsAdmin(page);
  const managerNav = page.locator('#nav-manager-analytics');
  await managerNav.scrollIntoViewIfNeeded();
  await managerNav.click();

  const csvButton = page.locator('#manager-export-shift-csv-btn');
  await expect(csvButton).toBeVisible({ timeout: 20000 });
  const csvDownloadPromise = page.waitForEvent('download');
  await csvButton.click();
  const csvDownload = await csvDownloadPromise;
  expect(csvDownload.suggestedFilename()).toMatch(/^shift-summary-\d{4}-\d{2}-\d{2}\.csv$/);

  const pdfDownloadPromise = page.waitForEvent('download');
  await page.locator('#manager-export-shift-pdf-btn').click();
  const pdfDownload = await pdfDownloadPromise;
  expect(pdfDownload.suggestedFilename()).toMatch(/^shift-summary-\d{4}-\d{2}-\d{2}\.pdf$/);
});

test('admin can filter and export offline conflict history from manager analytics', async ({ page }) => {
  await loginAsAdmin(page);
  const fixture = await seedConflictHistoryEntry(page);

  const managerNav = page.locator('#nav-manager-analytics');
  await managerNav.scrollIntoViewIfNeeded();
  await managerNav.click();

  const searchInput = page.locator('#manager-conflict-search-input');
  await expect(searchInput).toBeVisible({ timeout: 20000 });
  await searchInput.fill(fixture.actorSerial);
  await expect(page.locator('[data-testid="manager-conflict-history-row"]').filter({ hasText: fixture.actorSerial })).toBeVisible({ timeout: 20000 });

  await page.locator('#manager-conflict-remap-card').click();
  await page.locator('#manager-conflict-action-select').selectOption('remap');
  await expect(page.locator('[data-testid="manager-conflict-history-row"]').first()).toContainText('remap');

  await page.locator('#manager-clear-conflict-filters-btn').click();
  await expect(searchInput).toHaveValue('');

  const jsonDownloadPromise = page.waitForEvent('download');
  await page.locator('#manager-export-conflict-json-btn').click();
  const jsonDownload = await jsonDownloadPromise;
  expect(jsonDownload.suggestedFilename()).toMatch(/^offline-conflict-history-\d{4}-\d{2}-\d{2}\.json$/);

  const csvDownloadPromise = page.waitForEvent('download');
  await page.locator('#manager-export-conflict-csv-btn').click();
  const csvDownload = await csvDownloadPromise;
  expect(csvDownload.suggestedFilename()).toMatch(/^offline-conflict-history-\d{4}-\d{2}-\d{2}\.csv$/);
});



"""
Comprehensive backend tests for the e-commerce API.

Tests cover:
- Order creation with stock deduction (including variants)
- Coupon validation (expiry, min_spend, percentage vs fixed)
- Shift management (open, close, current)
- Product listing and flash sale pricing
"""
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient
from django.utils import timezone
from datetime import timedelta
import uuid
import json

from api.models import (
    User, Product, ProductVariant, Order, OrderItem,
    Shift, Coupon, FlashSale, Category, StaffDetail, DeliveryZone, Setting, AuditLog,
    KnowledgeBase, UserAddress
)


class OrderCreationTests(TestCase):
    """Test order creation, stock deduction, and variant handling."""

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            id='user-001',
            username='test@test.com',
            email='test@test.com',
            password='pass1234',
            name='Test User',
            role='customer'
        )
        self.product = Product.objects.create(
            id='prod-001',
            name='Test Product',
            price=1000,
            cost_price=500,
            stock=10,
            category='Electronics',
            sku='SKU-001'
        )
        self.variant = ProductVariant.objects.create(
            id='var-001',
            product=self.product,
            name='Color',
            value='Red',
            price_modifier=100,
            stock=5,
            sku='SKU-001-RED'
        )
        self.shift = Shift.objects.create(
            id='shift-001',
            user=self.user,
            starting_cash=5000,
            status='Open'
        )

    def test_create_order_basic(self):
        """Test basic order creation."""
        self.client.force_authenticate(user=self.user)
        data = {
            'customer_id': 'user-001',
            'customer_name': 'Test User',
            'total': 1000,
            'shift_id': 'shift-001',
            'items': [{
                'id': 'prod-001',
                'name': 'Test Product',
                'price': 1000,
                'quantity': 2
            }]
        }
        # Use basename for ModelViewSet actions
        url = '/api/orders' 
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 201)

        # Verify stock was deducted
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 8)  # 10 - 2

    def test_create_order_with_variant(self):
        """Test order creation with variant stock deduction."""
        self.client.force_authenticate(user=self.user)
        data = {
            'customer_id': 'user-001',
            'total': 1100,
            'shift_id': 'shift-001',
            'items': [{
                'id': 'prod-001',
                'name': 'Test Product (Red)',
                'price': 1100,
                'quantity': 3,
                'variantId': 'var-001'
            }]
        }
        url = '/api/orders'
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 201)

        # Verify both product and variant stock were deducted
        self.product.refresh_from_db()
        self.variant.refresh_from_db()
        self.assertEqual(self.product.stock, 7)   # 10 - 3
        self.assertEqual(self.variant.stock, 2)    # 5 - 3

    def test_create_order_guest(self):
        """Test order creation as a guest (no customer_id)."""
        data = {
            'customer_id': 'guest',
            'customer_name': 'Guest',
            'total': 1000,
            'items': [{
                'id': 'prod-001',
                'name': 'Test Product',
                'price': 1000,
                'quantity': 1
            }]
        }
        url = '/api/orders'
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 201)
        
        order = Order.objects.last()
        self.assertIsNone(order.customer)  # Guest = no customer FK

    def test_stock_cannot_go_below_zero(self):
        """Test that orders exceeding stock are rejected."""
        data = {
            'total': 15000,
            'items': [{
                'id': 'prod-001',
                'name': 'Test Product',
                'price': 1000,
                'quantity': 15  # More than available stock (10)
            }]
        }
        url = '/api/orders'
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 400)

        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 10)

    def test_order_total_is_recomputed_server_side(self):
        """Test that the server ignores client-supplied totals and item prices."""
        self.client.force_authenticate(user=self.user)
        data = {
            'customer_id': 'user-001',
            'deliveryMethod': 'pickup',
            'total': 1,
            'items': [{
                'id': 'prod-001',
                'name': 'Test Product',
                'price': 1,
                'quantity': 2
            }]
        }
        response = self.client.post('/api/orders', data, format='json')
        self.assertEqual(response.status_code, 201)
        order = Order.objects.get(id=response.json()['id'])
        self.assertEqual(order.total, 2140.0)

    def test_points_redemption_requires_customer_balance(self):
        """Test that redeemed points are validated and deducted on the server."""
        self.user.points = 300
        self.user.save(update_fields=['points'])
        self.client.force_authenticate(user=self.user)

        response = self.client.post(
            '/api/orders',
            {
                'customer_id': 'user-001',
                'deliveryMethod': 'pickup',
                'items': [{
                    'id': 'prod-001',
                    'quantity': 1
                }],
                'pointsToRedeem': 150,
            },
            format='json',
        )
        self.assertEqual(response.status_code, 201)
        self.user.refresh_from_db()
        self.assertEqual(self.user.points, 150)

    def test_invalid_coupon_is_rejected_during_order_creation(self):
        response = self.client.post(
            '/api/orders',
            {
                'customer_id': 'guest',
                'deliveryMethod': 'pickup',
                'couponCode': 'NOPE',
                'items': [{
                    'id': 'prod-001',
                    'quantity': 1
                }],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)


class CouponValidationTests(TestCase):
    """Test coupon validation logic."""

    def setUp(self):
        self.client = APIClient()
        self.active_coupon = Coupon.objects.create(
            id='coupon-001',
            code='SAVE10',
            type='percentage',
            value=10,
            min_spend=500,
            is_active=True,
            expiry_date=timezone.now() + timedelta(days=30)
        )
        self.expired_coupon = Coupon.objects.create(
            id='coupon-002',
            code='EXPIRED20',
            type='percentage',
            value=20,
            is_active=True,
            expiry_date=timezone.now() - timedelta(days=1)  # Expired yesterday
        )
        self.fixed_coupon = Coupon.objects.create(
            id='coupon-003',
            code='FLAT100',
            type='fixed',
            value=100,
            min_spend=0,
            is_active=True
        )
        self.inactive_coupon = Coupon.objects.create(
            id='coupon-004',
            code='INACTIVE',
            type='percentage',
            value=50,
            is_active=False
        )

    def test_valid_percentage_coupon(self):
        """Test valid percentage coupon returns correct discount."""
        url = reverse('validate_coupon')
        data = {'code': 'SAVE10', 'cartTotal': 1000}
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertTrue(result['valid'])
        self.assertEqual(result['discount'], 100.0)  # 10% of 1000

    def test_valid_fixed_coupon(self):
        """Test valid fixed coupon returns correct discount."""
        url = reverse('validate_coupon')
        data = {'code': 'FLAT100', 'cartTotal': 500}
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertTrue(result['valid'])
        self.assertEqual(result['discount'], 100)

    def test_expired_coupon_rejected(self):
        """Test expired coupon is rejected."""
        url = reverse('validate_coupon')
        data = {'code': 'EXPIRED20', 'cartTotal': 1000}
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 400)
        result = response.json()
        self.assertFalse(result['valid'])
        self.assertIn('expired', result['message'].lower())

    def test_min_spend_not_met(self):
        """Test coupon rejected when cart total is below min_spend."""
        url = reverse('validate_coupon')
        data = {'code': 'SAVE10', 'cartTotal': 100}  # min_spend is 500
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 400)
        result = response.json()
        self.assertFalse(result['valid'])
        self.assertIn('minimum', result['message'].lower())

    def test_inactive_coupon_rejected(self):
        """Test inactive coupon is rejected."""
        url = reverse('validate_coupon')
        data = {'code': 'INACTIVE', 'cartTotal': 1000}
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 400)

    def test_invalid_code_rejected(self):
        """Test non-existent coupon code is rejected."""
        url = reverse('validate_coupon')
        data = {'code': 'DOESNOTEXIST', 'cartTotal': 1000}
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 400)


class ShiftManagementTests(TestCase):
    """Test shift open/close/current logic."""

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            id='staff-001',
            username='staff@test.com',
            email='staff@test.com',
            password='pass1234',
            name='Staff User',
            role='staff'
        )
        self.client.force_authenticate(user=self.user)

    def test_no_open_shift_returns_null(self):
        """Test that current shift returns null when no shift is open."""
        url = reverse('current_shift')
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        # Handle empty or 'null' response correctly
        content = response.content.decode('utf-8')
        self.assertTrue(content == '' or content == 'null')

    def test_open_shift(self):
        """Test opening a new shift."""
        url = reverse('open_shift')
        data = {'starting_cash': 5000, 'userId': 'staff-001'}
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertTrue(result['success'])
        self.assertIn('shift', result)

    def test_current_shift_after_open(self):
        """Test current shift returns data after opening."""
        self.client.post(reverse('open_shift'), {'starting_cash': 3000}, format='json')
        url = reverse('current_shift')
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertIsNotNone(result)
        self.assertEqual(result['status'], 'Open')

    def test_close_shift(self):
        """Test closing a shift."""
        self.client.post(reverse('open_shift'), {'starting_cash': 3000}, format='json')
        url = reverse('close_shift')
        data = {'actual_cash': 3500, 'notes': 'End of day'}
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertTrue(result['success'])

    def test_close_shift_no_open_shift(self):
        """Test closing when no shift is open returns error."""
        url = reverse('close_shift')
        response = self.client.post(url, {'actual_cash': 0}, format='json')
        self.assertEqual(response.status_code, 400)

    def test_opening_new_shift_closes_old(self):
        """Test that opening a new shift auto-closes any existing open shift."""
        self.client.post(reverse('open_shift'), {'starting_cash': 1000}, format='json')
        first_shift = Shift.objects.filter(status='Open').first()
        first_shift_id = first_shift.id
        self.assertIsNotNone(first_shift)

        self.client.post(reverse('open_shift'), {'starting_cash': 2000}, format='json')
        
        first_shift = Shift.objects.get(id=first_shift_id)
        self.assertEqual(first_shift.status, 'Closed')
        
        open_shifts = Shift.objects.filter(status='Open')
        self.assertEqual(open_shifts.count(), 1)


class ProductTests(TestCase):
    """Test product listing and flash sale pricing."""

    def setUp(self):
        self.client = APIClient()
        self.product = Product.objects.create(
            id='prod-flash',
            name='Flash Product',
            price=2000,
            stock=10
        )
        FlashSale.objects.create(
            id='fs-001',
            product=self.product,
            discount_price=1500,
            is_active=True,
            start_time=timezone.now() - timedelta(hours=1),
            end_time=timezone.now() + timedelta(hours=23)
        )

    def test_product_list(self):
        """Test product list returns data."""
        # Router actions are often named 'product-list'
        url = '/api/products'
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)

    def test_flash_sale_price_included(self):
        """Test that flash sale price is included in product response."""
        url = f'/api/products/{self.product.id}'
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertEqual(result['flashSalePrice'], 1500)


class RegistrationAndRoleTests(TestCase):
    """Test role controls for registration and staff management."""

    def setUp(self):
        self.client = APIClient()
        self.admin_user = User.objects.create_user(
            id='admin-001',
            username='admin@test.com',
            email='admin@test.com',
            password='pass1234',
            name='Admin User',
            role=User.ROLE_ADMIN,
        )
        self.customer_user = User.objects.create_user(
            id='customer-001',
            username='customer@test.com',
            email='customer@test.com',
            password='pass1234',
            name='Customer User',
            role=User.ROLE_CUSTOMER,
        )

    def test_public_register_defaults_to_customer(self):
        response = self.client.post(
            reverse('register'),
            {
                'email': 'newcustomer@test.com',
                'password': 'pass1234',
                'name': 'New Customer',
            },
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        created_user = User.objects.get(email='newcustomer@test.com')
        self.assertEqual(created_user.role, User.ROLE_CUSTOMER)
        self.assertFalse(created_user.is_staff)

    def test_public_register_cannot_create_staff_role(self):
        response = self.client.post(
            reverse('register'),
            {
                'email': 'newstaff@test.com',
                'password': 'pass1234',
                'name': 'New Staff',
                'role': User.ROLE_STAFF,
            },
            format='json',
        )
        self.assertEqual(response.status_code, 403)
        self.assertFalse(User.objects.filter(email='newstaff@test.com').exists())

    def test_admin_can_register_staff_role(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post(
            reverse('register'),
            {
                'email': 'staffbyadmin@test.com',
                'password': 'pass1234',
                'name': 'Staff By Admin',
                'role': User.ROLE_STAFF,
            },
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        created_user = User.objects.get(email='staffbyadmin@test.com')
        self.assertEqual(created_user.role, User.ROLE_STAFF)
        self.assertTrue(created_user.is_staff)
        self.assertTrue(StaffDetail.objects.filter(user=created_user).exists())

    def test_invalid_role_rejected(self):
        response = self.client.post(
            reverse('register'),
            {
                'email': 'badrole@test.com',
                'password': 'pass1234',
                'name': 'Bad Role',
                'role': 'superadmin',
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)

    def test_login_and_me_include_addresses_shape(self):
        user = User.objects.create_user(
            id='user-address-001',
            username='address@test.com',
            email='address@test.com',
            password='pass1234',
            name='Address User',
            role='customer'
        )
        UserAddress.objects.create(
            id='addr-001',
            user=user,
            address='123 Test St',
            city='Vientiane',
            district='Sisattanak',
            is_default=True,
        )

        login_response = self.client.post(
            '/api/login',
            {'email': 'address@test.com', 'password': 'pass1234'},
            format='json',
        )
        self.assertEqual(login_response.status_code, 200)
        login_payload = login_response.json()
        self.assertEqual(login_payload['user']['addresses'][0]['address'], '123 Test St')
        self.assertEqual(login_payload['user']['addresses'][0]['state'], 'Sisattanak')
        self.assertEqual(login_payload['user']['wishlist'], [])

        token = login_payload['token']
        me_response = self.client.get(
            '/api/me',
            HTTP_AUTHORIZATION=f'Bearer {token}',
        )
        self.assertEqual(me_response.status_code, 200)
        me_payload = me_response.json()
        self.assertEqual(me_payload['user']['addresses'][0]['city'], 'Vientiane')

    def test_me_patch_updates_wishlist_and_addresses(self):
        user = User.objects.create_user(
            id='user-profile-001',
            username='profile@test.com',
            email='profile@test.com',
            password='pass1234',
            name='Profile User',
            role='customer'
        )
        self.client.force_authenticate(user=user)

        response = self.client.patch(
            '/api/me',
            {
                'wishlist': ['prod-001', 'prod-002'],
                'addresses': [
                    {
                        'address': '456 Updated Rd',
                        'city': 'Bangkok',
                        'state': 'Pathum Wan',
                        'isDefaultShipping': True,
                    }
                ],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        payload = response.json()['user']
        self.assertEqual(payload['wishlist'], ['prod-001', 'prod-002'])
        self.assertEqual(payload['addresses'][0]['address'], '456 Updated Rd')
        self.assertEqual(payload['addresses'][0]['state'], 'Pathum Wan')
        self.assertTrue(payload['addresses'][0]['isDefaultShipping'])
        self.assertFalse(payload['addresses'][0]['isDefaultBilling'])

    def test_non_admin_cannot_create_staff_record(self):
        self.client.force_authenticate(user=self.customer_user)
        response = self.client.post(
            '/api/staff',
            {
                'email': 'staff1@test.com',
                'password': 'pass1234',
                'name': 'Staff One',
                'role': User.ROLE_STAFF,
            },
            format='json',
        )
        self.assertEqual(response.status_code, 403)

    def test_admin_can_create_staff_record(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post(
            '/api/staff',
            {
                'email': 'staff2@test.com',
                'password': 'pass1234',
                'name': 'Staff Two',
                'role': User.ROLE_STAFF,
                'salary': 1000,
                'status': 'Active',
            },
            format='json',
        )
        self.assertEqual(response.status_code, 201)
        created_user = User.objects.get(email='staff2@test.com')
        self.assertEqual(created_user.role, User.ROLE_STAFF)
        self.assertTrue(StaffDetail.objects.filter(user=created_user).exists())
        audit_log = AuditLog.objects.latest('id')
        self.assertEqual(audit_log.action, 'staff.created')
        self.assertIn('staff2@test.com', audit_log.details)


class PermissionHardeningTests(TestCase):
    """Test tightened API permissions for admin-facing endpoints."""

    def setUp(self):
        self.client = APIClient()
        self.admin_user = User.objects.create_user(
            id='perm-admin-001',
            username='perm-admin@test.com',
            email='perm-admin@test.com',
            password='pass1234',
            name='Perm Admin',
            role=User.ROLE_ADMIN,
        )
        self.staff_user = User.objects.create_user(
            id='perm-staff-001',
            username='perm-staff@test.com',
            email='perm-staff@test.com',
            password='pass1234',
            name='Perm Staff',
            role=User.ROLE_STAFF,
        )
        self.customer_user = User.objects.create_user(
            id='perm-customer-001',
            username='perm-customer@test.com',
            email='perm-customer@test.com',
            password='pass1234',
            name='Perm Customer',
            role=User.ROLE_CUSTOMER,
        )
        self.order = Order.objects.create(
            id='perm-order-001',
            customer=self.customer_user,
            customer_name='Perm Customer',
            total=1234,
            status='Pending',
            email='private@test.com',
            phone='02055550000',
            shippingAddress='Secret Address',
        )

    def test_customers_requires_admin(self):
        response = self.client.get(reverse('customers'))
        self.assertEqual(response.status_code, 401)

        self.client.force_authenticate(user=self.staff_user)
        response = self.client.get(reverse('customers'))
        self.assertEqual(response.status_code, 403)

        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get(reverse('customers'))
        self.assertEqual(response.status_code, 200)

    def test_public_category_read_admin_write(self):
        response = self.client.get('/api/categories')
        self.assertEqual(response.status_code, 200)

        response = self.client.post('/api/categories', {'name': 'New Category'}, format='json')
        self.assertEqual(response.status_code, 401)

        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post('/api/categories', {'id': 'cat-new', 'name': 'New Category'}, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(AuditLog.objects.latest('id').action, 'categories.created')

        response = self.client.patch('/api/categories/cat-new', {'name': 'Updated Category'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(AuditLog.objects.latest('id').action, 'categories.updated')

        response = self.client.delete('/api/categories/cat-new')
        self.assertEqual(response.status_code, 204)
        self.assertEqual(AuditLog.objects.latest('id').action, 'categories.deleted')

    def test_shift_endpoints_require_staff_or_admin(self):
        self.client.force_authenticate(user=None)
        response = self.client.get(reverse('current_shift'))
        self.assertEqual(response.status_code, 401)

        self.client.force_authenticate(user=self.staff_user)
        response = self.client.post(reverse('open_shift'), {'starting_cash': 1000}, format='json')
        self.assertEqual(response.status_code, 200)

    def test_inventory_reads_require_staff_or_admin(self):
        response = self.client.get('/api/inventory/batches')
        self.assertEqual(response.status_code, 401)

        self.client.force_authenticate(user=self.staff_user)
        response = self.client.get('/api/inventory/batches')
        self.assertEqual(response.status_code, 200)

    def test_order_list_requires_authentication(self):
        response = self.client.get('/api/orders')
        self.assertEqual(response.status_code, 401)

    def test_customer_only_sees_their_own_orders(self):
        other_customer = User.objects.create_user(
            id='perm-customer-002',
            username='perm-customer-2@test.com',
            email='perm-customer-2@test.com',
            password='pass1234',
            name='Other Customer',
            role=User.ROLE_CUSTOMER,
        )
        Order.objects.create(
            id='perm-order-002',
            customer=other_customer,
            customer_name='Other Customer',
            total=999,
            status='Pending',
        )

        self.client.force_authenticate(user=self.customer_user)
        response = self.client.get('/api/orders')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        rows = payload['results'] if isinstance(payload, dict) else payload
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['id'], self.order.id)

    def test_public_order_retrieve_requires_tracking_token(self):
        OrderItem.objects.create(
            order=self.order,
            product=None,
            name='Visible Item',
            price=500,
            quantity=1,
        )

        response = self.client.get(f'/api/orders/{self.order.id}')
        self.assertEqual(response.status_code, 403)
        self.assertIn('tracking access token', response.json()['detail'].lower())

    def test_public_order_retrieve_with_valid_tracking_token_returns_limited_payload(self):
        product = Product.objects.create(
            id='perm-product-001',
            name='Visible Product',
            price=500,
            stock=10,
            category='Electronics',
            image='https://example.com/product.png',
        )
        variant = ProductVariant.objects.create(
            id='perm-variant-001',
            product=product,
            name='Color',
            value='Blue',
            price_modifier=0,
            stock=10,
        )
        self.order.discount = 25
        self.order.points_redeemed = 10
        self.order.couponCode = 'SAVE25'
        self.order.save(update_fields=['discount', 'points_redeemed', 'couponCode'])
        OrderItem.objects.create(
            order=self.order,
            product=product,
            name='Visible Item',
            price=500,
            quantity=1,
            selectedColor='Blue',
            variant=variant,
        )

        response = self.client.get(
            f'/api/orders/{self.order.id}?access_token={self.order.tracking_access_token}'
        )
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload['id'], self.order.id)
        self.assertNotIn('email', payload)
        self.assertNotIn('phone', payload)
        self.assertNotIn('shippingAddress', payload)
        self.assertEqual(payload['customer_name'], 'Perm Customer')
        self.assertEqual(payload['discount'], 25.0)
        self.assertEqual(payload['points_redeemed'], 10)
        self.assertEqual(payload['couponCode'], 'SAVE25')
        self.assertEqual(payload['items'][0]['name'], 'Visible Item')
        self.assertEqual(payload['items'][0]['product'], product.id)
        self.assertEqual(payload['items'][0]['productId'], product.id)
        self.assertEqual(payload['items'][0]['image'], product.image)
        self.assertEqual(payload['items'][0]['category'], 'Electronics')
        self.assertEqual(payload['items'][0]['variant'], variant.id)
        self.assertEqual(payload['items'][0]['variantId'], variant.id)
        self.assertEqual(payload['items'][0]['variantLabel'], 'Color: Blue')

    def test_customer_order_retrieve_includes_stable_item_display_fields(self):
        product = Product.objects.create(
            id='perm-product-002',
            name='Owned Product',
            price=700,
            stock=5,
            category='Accessories',
            image='https://example.com/owned-product.png',
        )
        OrderItem.objects.create(
            order=self.order,
            product=product,
            name='Owned Product Snapshot',
            price=700,
            quantity=2,
            selectedSize='XL',
        )

        self.client.force_authenticate(user=self.customer_user)
        response = self.client.get(f'/api/orders/{self.order.id}')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload['items'][0]['product'], product.id)
        self.assertEqual(payload['items'][0]['productId'], product.id)
        self.assertEqual(payload['items'][0]['image'], product.image)
        self.assertEqual(payload['items'][0]['category'], 'Accessories')
        self.assertEqual(payload['items'][0]['variantLabel'], 'Size: XL')

    def test_coupon_crud_is_admin_write_public_read(self):
        coupon = Coupon.objects.create(
            id='perm-coupon-001',
            code='SPRING15',
            type='percentage',
            value=15,
            is_active=True,
        )

        response = self.client.get('/api/coupons')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        results = payload['results'] if isinstance(payload, dict) else payload
        self.assertEqual(len(results), 1)

        response = self.client.post(
            '/api/coupons',
            {'code': 'NEW10', 'type': 'percentage', 'value': 10},
            format='json',
        )
        self.assertEqual(response.status_code, 401)

        self.client.force_authenticate(user=self.staff_user)
        response = self.client.put(
            f'/api/coupons/{coupon.id}',
            {'code': 'SPRING20', 'type': 'percentage', 'value': 20},
            format='json',
        )
        self.assertEqual(response.status_code, 403)

        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post(
            '/api/coupons',
            {'code': 'NEW10', 'type': 'percentage', 'value': 10},
            format='json',
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(AuditLog.objects.latest('id').action, 'coupons.created')

        created_id = response.json()['id']
        response = self.client.patch(
            f'/api/coupons/{created_id}',
            {'is_active': False},
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(AuditLog.objects.latest('id').action, 'coupons.updated')

        response = self.client.delete(f'/api/coupons/{created_id}')
        self.assertEqual(response.status_code, 204)
        self.assertEqual(AuditLog.objects.latest('id').action, 'coupons.deleted')

    def test_delivery_zone_crud_is_admin_write_public_read(self):
        zone = DeliveryZone.objects.create(
            name='Central',
            region='Central',
            base_fee=150,
            min_order=1000,
            is_active=True,
        )

        response = self.client.get('/api/delivery-zones')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        results = payload['results'] if isinstance(payload, dict) else payload
        self.assertEqual(len(results), 1)

        response = self.client.post(
            '/api/delivery-zones',
            {'name': 'North', 'region': 'North', 'base_fee': 200, 'min_order': 1200},
            format='json',
        )
        self.assertEqual(response.status_code, 401)

        self.client.force_authenticate(user=self.staff_user)
        response = self.client.put(
            f'/api/delivery-zones/{zone.id}',
            {'name': 'Central Updated', 'region': 'Central', 'base_fee': 175, 'min_order': 1000, 'is_active': True},
            format='json',
        )
        self.assertEqual(response.status_code, 403)

        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post(
            '/api/delivery-zones',
            {'name': 'North', 'region': 'North', 'base_fee': 200, 'min_order': 1200},
            format='json',
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(AuditLog.objects.latest('id').action, 'delivery_zones.created')

        created_id = response.json()['id']
        response = self.client.patch(
            f'/api/delivery-zones/{created_id}',
            {'is_active': False},
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(AuditLog.objects.latest('id').action, 'delivery_zones.updated')

        response = self.client.delete(f'/api/delivery-zones/{created_id}')
        self.assertEqual(response.status_code, 204)
        self.assertEqual(AuditLog.objects.latest('id').action, 'delivery_zones.deleted')

    def test_product_crud_writes_audit_logs(self):
        self.client.force_authenticate(user=self.admin_user)

        response = self.client.post(
            '/api/products',
            {'id': 'prod-audit-001', 'name': 'Audit Product', 'price': 1000, 'stock': 5, 'category': 'Electronics'},
            format='json',
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(AuditLog.objects.latest('id').action, 'products.created')

        response = self.client.patch(
            '/api/products/prod-audit-001',
            {'name': 'Audit Product Updated'},
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(AuditLog.objects.latest('id').action, 'products.updated')

        response = self.client.delete('/api/products/prod-audit-001')
        self.assertEqual(response.status_code, 204)
        self.assertEqual(AuditLog.objects.latest('id').action, 'products.deleted')

    def test_flash_sale_crud_writes_audit_logs(self):
        product = Product.objects.create(
            id='prod-flash-audit',
            name='Flash Audit Product',
            price=2000,
            stock=10,
        )
        self.client.force_authenticate(user=self.admin_user)

        response = self.client.post(
            '/api/flash-sales',
            {'id': 'fs-audit-001', 'product': product.id, 'discount_price': 1500, 'is_active': True},
            format='json',
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(AuditLog.objects.latest('id').action, 'flash_sales.created')

        response = self.client.patch(
            '/api/flash-sales/fs-audit-001',
            {'discount_price': 1400},
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(AuditLog.objects.latest('id').action, 'flash_sales.updated')

        response = self.client.delete('/api/flash-sales/fs-audit-001')
        self.assertEqual(response.status_code, 204)
        self.assertEqual(AuditLog.objects.latest('id').action, 'flash_sales.deleted')

    def test_knowledge_base_crud_writes_audit_logs(self):
        self.client.force_authenticate(user=self.admin_user)

        response = self.client.post(
            '/api/knowledge-base',
            {'id': 'kb-audit-001', 'question': 'How do I return an order?', 'answer': 'Contact support.', 'keywords': 'return,order'},
            format='json',
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(AuditLog.objects.latest('id').action, 'knowledge_base.created')

        response = self.client.patch(
            '/api/knowledge-base/kb-audit-001',
            {'answer': 'Contact support within 7 days.'},
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(AuditLog.objects.latest('id').action, 'knowledge_base.updated')

        response = self.client.delete('/api/knowledge-base/kb-audit-001')
        self.assertEqual(response.status_code, 204)
        self.assertEqual(AuditLog.objects.latest('id').action, 'knowledge_base.deleted')

    def test_marketing_settings_are_seeded_and_publicly_readable(self):
        response = self.client.get('/api/settings')
        self.assertEqual(response.status_code, 200)

        payload = response.json()
        rows = payload['results'] if isinstance(payload, dict) else payload
        keyed_rows = {row['key']: row['value'] for row in rows}
        self.assertIn('enableGuestCheckout', keyed_rows)
        self.assertIn('enableCOD', keyed_rows)
        self.assertIn('freeShippingThreshold', keyed_rows)
        self.assertEqual(json.loads(keyed_rows['enableGuestCheckout']), True)
        self.assertEqual(json.loads(keyed_rows['enableCOD']), True)
        self.assertEqual(json.loads(keyed_rows['freeShippingThreshold']), 500000)

        slides_response = self.client.get('/api/settings/marketing_slides')
        news_response = self.client.get('/api/settings/marketing_news')
        self.assertEqual(slides_response.status_code, 200)
        self.assertEqual(news_response.status_code, 200)

        slides = json.loads(slides_response.json()['value'])
        news_items = json.loads(news_response.json()['value'])
        self.assertGreaterEqual(len(slides), 1)
        self.assertGreaterEqual(len(news_items), 1)

    def test_marketing_settings_are_admin_write_only(self):
        response = self.client.put(
            '/api/settings/marketing_slides',
            {'key': 'marketing_slides', 'value': json.dumps([{'id': 1, 'title': 'Blocked'}])},
            format='json',
        )
        self.assertEqual(response.status_code, 401)

        self.client.force_authenticate(user=self.staff_user)
        response = self.client.put(
            '/api/settings/marketing_slides',
            {'key': 'marketing_slides', 'value': json.dumps([{'id': 1, 'title': 'Blocked'}])},
            format='json',
        )
        self.assertEqual(response.status_code, 403)

        self.client.force_authenticate(user=self.admin_user)
        updated_payload = json.dumps([
            {
                'id': 99,
                'title': 'Admin Slide',
                'subtitle': 'Updated',
                'description': 'Saved from test',
                'cta': 'Shop',
                'image': 'https://example.com/test.jpg',
                'color': 'from-slate-700 to-slate-900',
            }
        ])
        response = self.client.put(
            '/api/settings/marketing_slides',
            {'key': 'marketing_slides', 'value': updated_payload},
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Setting.objects.get(key='marketing_slides').value, updated_payload)

    def test_settings_put_uses_lookup_key_when_payload_omits_key(self):
        self.client.force_authenticate(user=self.admin_user)
        updated_payload = json.dumps([
            {'id': 100, 'content': 'Lookup Key Works', 'active': True}
        ])

        response = self.client.put(
            '/api/settings/marketing_news',
            {'value': updated_payload},
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['key'], 'marketing_news')
        self.assertEqual(Setting.objects.get(key='marketing_news').value, updated_payload)

    def test_invalid_marketing_slides_payload_is_rejected(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.put(
            '/api/settings/marketing_slides',
            {'value': json.dumps([{'id': 1, 'title': 'Broken Slide'}])},
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn('value', response.json())

    def test_duplicate_marketing_news_ids_are_rejected(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.put(
            '/api/settings/marketing_news',
            {'value': json.dumps([
                {'id': 1, 'content': 'First', 'active': True},
                {'id': 1, 'content': 'Duplicate', 'active': False},
            ])},
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn('value', response.json())

    def test_invalid_core_setting_type_is_rejected(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.put(
            '/api/settings/enableCOD',
            {'value': json.dumps('false')},
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn('value', response.json())

    def test_setting_updates_create_audit_log(self):
        self.client.force_authenticate(user=self.admin_user)

        response = self.client.put(
            '/api/settings/enableCOD',
            {'value': json.dumps(False)},
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        audit_log = AuditLog.objects.latest('id')
        self.assertEqual(audit_log.user, self.admin_user)
        self.assertEqual(audit_log.action, 'settings.updated')
        self.assertIn('enableCOD', audit_log.details)

    def test_audit_logs_require_admin_and_list_recent_events(self):
        AuditLog.objects.create(
            user=self.admin_user,
            action='settings.updated',
            details='Updated setting "enableCOD".',
            ip_address='127.0.0.1',
        )

        response = self.client.get('/api/audit-logs')
        self.assertEqual(response.status_code, 401)

        self.client.force_authenticate(user=self.staff_user)
        response = self.client.get('/api/audit-logs')
        self.assertEqual(response.status_code, 403)

        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get('/api/audit-logs')
        self.assertEqual(response.status_code, 200)

        payload = response.json()
        rows = payload['results'] if isinstance(payload, dict) else payload
        self.assertGreaterEqual(len(rows), 1)
        self.assertEqual(rows[0]['action'], 'settings.updated')
        self.assertEqual(rows[0]['userName'], 'Perm Admin')

    def test_audit_logs_support_scope_action_search_and_actor_filters(self):
        AuditLog.objects.create(
            user=self.admin_user,
            action='settings.updated',
            details='Updated setting "enableCOD".',
            ip_address='127.0.0.1',
        )
        AuditLog.objects.create(
            user=self.admin_user,
            action='coupons.created',
            details='Created coupon "SPRING20".',
            ip_address='127.0.0.1',
        )

        self.client.force_authenticate(user=self.admin_user)

        response = self.client.get('/api/audit-logs?action=coupons.created')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        rows = payload['results'] if isinstance(payload, dict) else payload
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['action'], 'coupons.created')

        response = self.client.get('/api/audit-logs?scope=coupons')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        rows = payload['results'] if isinstance(payload, dict) else payload
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['action'], 'coupons.created')

        response = self.client.get('/api/audit-logs?search=SPRING20')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        rows = payload['results'] if isinstance(payload, dict) else payload
        self.assertEqual(len(rows), 1)
        self.assertIn('SPRING20', rows[0]['details'])

        response = self.client.get('/api/audit-logs?actor=perm-admin@test.com')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        rows = payload['results'] if isinstance(payload, dict) else payload
        self.assertEqual(len(rows), 2)
        self.assertTrue(all(row['userName'] == 'Perm Admin' for row in rows))

        AuditLog.objects.create(
            user=None,
            action='settings.updated',
            details='System touched a setting.',
            ip_address='127.0.0.1',
        )
        response = self.client.get('/api/audit-logs?actor=system')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        rows = payload['results'] if isinstance(payload, dict) else payload
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['userName'], 'System')

    def test_audit_logs_support_days_filter(self):
        recent_log = AuditLog.objects.create(
            user=self.admin_user,
            action='settings.updated',
            details='Updated setting "enableCOD".',
            ip_address='127.0.0.1',
        )
        older_log = AuditLog.objects.create(
            user=self.admin_user,
            action='coupons.created',
            details='Created coupon "OLD15".',
            ip_address='127.0.0.1',
        )
        AuditLog.objects.filter(id=older_log.id).update(
            timestamp=timezone.now() - timedelta(days=10)
        )

        self.client.force_authenticate(user=self.admin_user)

        response = self.client.get('/api/audit-logs?days=7')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        rows = payload['results'] if isinstance(payload, dict) else payload
        ids = {row['id'] for row in rows}
        self.assertIn(recent_log.id, ids)
        self.assertNotIn(older_log.id, ids)

    def test_audit_logs_support_date_range_filters(self):
        middle_log = AuditLog.objects.create(
            user=self.admin_user,
            action='settings.updated',
            details='Updated setting "enableCOD".',
            ip_address='127.0.0.1',
        )
        older_log = AuditLog.objects.create(
            user=self.admin_user,
            action='coupons.created',
            details='Created coupon "OLDER".',
            ip_address='127.0.0.1',
        )
        newer_log = AuditLog.objects.create(
            user=self.admin_user,
            action='coupons.updated',
            details='Updated coupon "NEWER".',
            ip_address='127.0.0.1',
        )
        AuditLog.objects.filter(id=older_log.id).update(
            timestamp=timezone.now() - timedelta(days=10)
        )
        AuditLog.objects.filter(id=middle_log.id).update(
            timestamp=timezone.now() - timedelta(days=4)
        )
        AuditLog.objects.filter(id=newer_log.id).update(
            timestamp=timezone.now() - timedelta(days=1)
        )

        self.client.force_authenticate(user=self.admin_user)

        date_from = (timezone.now() - timedelta(days=5)).date().isoformat()
        date_to = (timezone.now() - timedelta(days=2)).date().isoformat()
        response = self.client.get(f'/api/audit-logs?date_from={date_from}&date_to={date_to}')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        rows = payload['results'] if isinstance(payload, dict) else payload
        ids = {row['id'] for row in rows}
        self.assertIn(middle_log.id, ids)
        self.assertNotIn(older_log.id, ids)
        self.assertNotIn(newer_log.id, ids)

    def test_audit_logs_support_page_size_query_param(self):
        AuditLog.objects.create(
            user=self.admin_user,
            action='settings.updated',
            details='Updated setting "enableCOD".',
            ip_address='127.0.0.1',
        )
        AuditLog.objects.create(
            user=self.admin_user,
            action='coupons.created',
            details='Created coupon "SPRING20".',
            ip_address='127.0.0.1',
        )

        self.client.force_authenticate(user=self.admin_user)

        response = self.client.get('/api/audit-logs?page_size=1')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload['count'], 2)
        self.assertEqual(len(payload['results']), 1)

    def test_audit_logs_support_timestamp_ordering(self):
        newer_log = AuditLog.objects.create(
            user=self.admin_user,
            action='settings.updated',
            details='Updated setting "enableCOD".',
            ip_address='127.0.0.1',
        )
        older_log = AuditLog.objects.create(
            user=self.admin_user,
            action='coupons.created',
            details='Created coupon "SPRING20".',
            ip_address='127.0.0.1',
        )
        AuditLog.objects.filter(id=older_log.id).update(
            timestamp=timezone.now() - timedelta(days=3)
        )

        self.client.force_authenticate(user=self.admin_user)

        response = self.client.get('/api/audit-logs?ordering=timestamp')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        rows = payload['results'] if isinstance(payload, dict) else payload
        self.assertEqual(rows[0]['id'], older_log.id)
        self.assertEqual(rows[1]['id'], newer_log.id)

        response = self.client.get('/api/audit-logs?ordering=-timestamp')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        rows = payload['results'] if isinstance(payload, dict) else payload
        self.assertEqual(rows[0]['id'], newer_log.id)
        self.assertEqual(rows[1]['id'], older_log.id)

    def test_audit_logs_export_supports_filters_and_formats(self):
        AuditLog.objects.create(
            user=self.admin_user,
            action='settings.updated',
            details='Updated setting "enableCOD".',
            ip_address='127.0.0.1',
        )
        AuditLog.objects.create(
            user=self.admin_user,
            action='coupons.created',
            details='Created coupon "SPRING20".',
            ip_address='127.0.0.1',
        )

        self.client.force_authenticate(user=self.admin_user)
        export_url = reverse('audit_logs_export')

        response = self.client.get(f'{export_url}?action=coupons.created&export_format=json')
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response['Content-Type'].startswith('application/json'))
        self.assertIn('attachment; filename="prostore-audit-logs-', response['Content-Disposition'])
        payload = json.loads(response.content.decode('utf-8'))
        self.assertEqual(len(payload), 1)
        self.assertEqual(payload[0]['action'], 'coupons.created')

        response = self.client.get(f'{export_url}?scope=coupons&action=coupons.created&export_format=csv')
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response['Content-Type'].startswith('text/csv'))
        self.assertIn('attachment; filename="prostore-audit-logs-', response['Content-Disposition'])
        content = response.content.decode('utf-8')
        self.assertIn('timestamp,action,details,userName,ip_address', content)
        self.assertIn('coupons.created', content)

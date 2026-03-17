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
    Shift, Coupon, FlashSale, Category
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
        """Test that stock is clamped to 0, not negative."""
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
        self.assertEqual(response.status_code, 201)

        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 0)  # Clamped at 0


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

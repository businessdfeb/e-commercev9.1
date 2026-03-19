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
    KnowledgeBase, UserAddress, SerialNumber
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

    def test_guest_cannot_redeem_points(self):
        response = self.client.post(
            '/api/orders',
            {
                'customer_id': 'guest',
                'deliveryMethod': 'pickup',
                'items': [{
                    'id': 'prod-001',
                    'quantity': 1
                }],
                'pointsToRedeem': 50,
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Only signed-in customers can redeem points.', response.json().get('pointsToRedeem', []))

    def test_points_redemption_cannot_exceed_payable_total(self):
        self.user.points = 5000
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
                'pointsToRedeem': 5000,
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Redeemed points cannot exceed the payable total.', response.json().get('pointsToRedeem', []))

    def test_cash_tendered_and_change_due_are_saved_as_structured_fields(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.post(
            '/api/orders',
            {
                'customer_id': 'user-001',
                'deliveryMethod': 'pickup',
                'paymentMethod': 'Cash',
                'cashTendered': 5000,
                'changeDue': 2860,
                'items': [{
                    'id': 'prod-001',
                    'quantity': 2,
                }]
            },
            format='json',
        )
        self.assertEqual(response.status_code, 201)
        order = Order.objects.get(id=response.json()['id'])
        self.assertEqual(order.cash_tendered, 5000)
        self.assertEqual(order.change_due, 2860)

    def test_cash_payment_requires_tendered_amount_to_cover_total(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.post(
            '/api/orders',
            {
                'customer_id': 'user-001',
                'deliveryMethod': 'pickup',
                'paymentMethod': 'Cash',
                'cashTendered': 1000,
                'items': [{
                    'id': 'prod-001',
                    'quantity': 2,
                }]
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn(
            'Cash tendered must be greater than or equal to the order total.',
            response.json().get('cashTendered', []),
        )
        self.assertEqual(Order.objects.count(), 0)

    def test_cash_payment_recalculates_change_due_from_total(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.post(
            '/api/orders',
            {
                'customer_id': 'user-001',
                'deliveryMethod': 'pickup',
                'paymentMethod': 'Cash',
                'cashTendered': 5000,
                'changeDue': 0,
                'items': [{
                    'id': 'prod-001',
                    'quantity': 2,
                }]
            },
            format='json',
        )
        self.assertEqual(response.status_code, 201)
        order = Order.objects.get(id=response.json()['id'])
        self.assertEqual(order.cash_tendered, 5000)
        self.assertEqual(order.change_due, 2860)

    def test_points_redemption_rejects_non_numeric_values(self):
        self.user.points = 500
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
                'pointsToRedeem': 'abc',
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Points redeemed must be a whole number.', response.json().get('pointsToRedeem', []))
        self.user.refresh_from_db()
        self.assertEqual(self.user.points, 500)

    def test_points_redemption_rejects_fractional_values(self):
        self.user.points = 500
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
                'pointsToRedeem': 12.5,
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Points redeemed must be a whole number.', response.json().get('pointsToRedeem', []))
        self.user.refresh_from_db()
        self.assertEqual(self.user.points, 500)

    def test_customer_cannot_place_order_for_another_customer(self):
        other_user = User.objects.create_user(
            id='user-002',
            username='other@test.com',
            email='other@test.com',
            password='pass1234',
            name='Other User',
            role='customer'
        )
        self.client.force_authenticate(user=self.user)

        response = self.client.post(
            '/api/orders',
            {
                'customer_id': other_user.id,
                'deliveryMethod': 'pickup',
                'items': [{
                    'id': 'prod-001',
                    'quantity': 1
                }],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 403)
        self.assertEqual(Order.objects.count(), 0)

    def test_guest_cannot_set_registered_customer_id(self):
        response = self.client.post(
            '/api/orders',
            {
                'customer_id': self.user.id,
                'deliveryMethod': 'pickup',
                'items': [{
                    'id': 'prod-001',
                    'quantity': 1
                }],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Guest checkout cannot set a registered customer id.', response.json().get('customer_id', []))

    def test_order_rejects_unknown_shift_id(self):
        self.client.force_authenticate(user=self.user)

        response = self.client.post(
            '/api/orders',
            {
                'customer_id': self.user.id,
                'deliveryMethod': 'pickup',
                'shift_id': 'shift-missing',
                'items': [{
                    'id': 'prod-001',
                    'quantity': 1
                }],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Shift shift-missing does not exist.', response.json().get('shift_id', []))
        self.assertEqual(Order.objects.count(), 0)

    def test_requires_serial_product_rejects_missing_serial_numbers(self):
        serial_product = Product.objects.create(
            id='prod-serial-001',
            name='Serial Product',
            price=2000,
            cost_price=1000,
            stock=2,
            category='Electronics',
            requires_serial=True,
        )
        SerialNumber.objects.create(number='SER-001', product=serial_product, status='Available')
        SerialNumber.objects.create(number='SER-002', product=serial_product, status='Available')
        self.client.force_authenticate(user=self.user)

        response = self.client.post(
            '/api/orders',
            {
                'customer_id': self.user.id,
                'deliveryMethod': 'pickup',
                'items': [{
                    'id': serial_product.id,
                    'quantity': 1
                }],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Serial numbers are required for product Serial Product.', response.json().get('items', []))
        serial_product.refresh_from_db()
        self.assertEqual(serial_product.stock, 2)

    def test_requires_serial_product_rejects_unavailable_serial_number(self):
        serial_product = Product.objects.create(
            id='prod-serial-002',
            name='Unavailable Serial Product',
            price=2000,
            cost_price=1000,
            stock=2,
            category='Electronics',
            requires_serial=True,
        )
        sold_serial = SerialNumber.objects.create(number='SER-SOLD-001', product=serial_product, status='Sold')
        self.client.force_authenticate(user=self.user)

        response = self.client.post(
            '/api/orders',
            {
                'customer_id': self.user.id,
                'deliveryMethod': 'pickup',
                'items': [{
                    'id': serial_product.id,
                    'quantity': 1,
                    'serialNumbers': [sold_serial.number]
                }],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn(f'Serial number {sold_serial.number} is unavailable.', response.json().get('items', []))
        serial_product.refresh_from_db()
        self.assertEqual(serial_product.stock, 2)

    def test_requires_serial_product_assigns_serials_and_marks_them_sold(self):
        serial_product = Product.objects.create(
            id='prod-serial-003',
            name='Assigned Serial Product',
            price=2500,
            cost_price=1200,
            stock=3,
            category='Electronics',
            requires_serial=True,
        )
        serial_one = SerialNumber.objects.create(number='SER-ASSIGN-001', product=serial_product, status='Available')
        serial_two = SerialNumber.objects.create(number='SER-ASSIGN-002', product=serial_product, status='Available')
        self.client.force_authenticate(user=self.user)

        response = self.client.post(
            '/api/orders',
            {
                'customer_id': self.user.id,
                'deliveryMethod': 'pickup',
                'items': [{
                    'id': serial_product.id,
                    'quantity': 2,
                    'serialNumbers': [serial_one.number, serial_two.number]
                }],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 201)

        order = Order.objects.get(id=response.json()['id'])
        order_item = order.items.get(product=serial_product)
        serial_one.refresh_from_db()
        serial_two.refresh_from_db()
        serial_product.refresh_from_db()

        self.assertEqual(serial_one.status, 'Sold')
        self.assertEqual(serial_two.status, 'Sold')
        self.assertEqual(serial_one.order_item_id, order_item.id)
        self.assertEqual(serial_two.order_item_id, order_item.id)
        self.assertEqual(serial_product.stock, 1)

    def test_order_rejects_non_numeric_quantity(self):
        response = self.client.post(
            '/api/orders',
            {
                'customer_id': 'guest',
                'deliveryMethod': 'pickup',
                'items': [{
                    'id': 'prod-001',
                    'quantity': 'abc'
                }],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Invalid quantity for product prod-001.', response.json().get('items', []))

    def test_order_rejects_non_positive_quantity(self):
        response = self.client.post(
            '/api/orders',
            {
                'customer_id': 'guest',
                'deliveryMethod': 'pickup',
                'items': [{
                    'id': 'prod-001',
                    'quantity': 0
                }],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Quantity must be positive for product prod-001.', response.json().get('items', []))

    def test_valid_coupon_increments_usage_count(self):
        coupon = Coupon.objects.create(
            id='coupon-order-001',
            code='ORDER10',
            type='percentage',
            value=10,
            min_spend=0,
            usage_count=0,
            is_active=True,
            expiry_date=timezone.now() + timedelta(days=30)
        )

        response = self.client.post(
            '/api/orders',
            {
                'customer_id': 'guest',
                'deliveryMethod': 'pickup',
                'couponCode': coupon.code,
                'items': [{
                    'id': 'prod-001',
                    'quantity': 1
                }],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 201)
        coupon.refresh_from_db()
        self.assertEqual(coupon.usage_count, 1)

    def test_admin_deleting_non_cancelled_order_restores_stock_and_serials(self):
        serial_product = Product.objects.create(
            id='prod-serial-delete-001',
            name='Delete Serial Product',
            price=2000,
            cost_price=1000,
            stock=1,
            category='Electronics',
            requires_serial=True,
        )
        serial_variant = ProductVariant.objects.create(
            id='var-serial-delete-001',
            product=serial_product,
            name='Color',
            value='Black',
            price_modifier=0,
            stock=1,
        )
        serial = SerialNumber.objects.create(
            number='SER-DELETE-001',
            product=serial_product,
            variant=serial_variant,
            status='Available',
        )

        self.client.force_authenticate(user=self.user)
        create_response = self.client.post(
            '/api/orders',
            {
                'customer_id': self.user.id,
                'deliveryMethod': 'pickup',
                'items': [{
                    'id': serial_product.id,
                    'quantity': 1,
                    'variantId': serial_variant.id,
                    'serialNumbers': [serial.number],
                }],
            },
            format='json',
        )
        self.assertEqual(create_response.status_code, 201)
        order_id = create_response.json()['id']

        admin_user = User.objects.create_user(
            id='admin-delete-001',
            username='admin-delete@test.com',
            email='admin-delete@test.com',
            password='pass1234',
            role=User.ROLE_ADMIN,
        )
        self.client.force_authenticate(user=admin_user)
        delete_response = self.client.delete(f'/api/orders/{order_id}')
        self.assertEqual(delete_response.status_code, 204)

        serial_product.refresh_from_db()
        serial_variant.refresh_from_db()
        serial.refresh_from_db()
        self.assertEqual(serial_product.stock, 1)
        self.assertEqual(serial_variant.stock, 1)
        self.assertEqual(serial.status, 'Available')
        self.assertIsNone(serial.order_item_id)
        latest_log = AuditLog.objects.latest('timestamp')
        self.assertEqual(latest_log.action, 'orders.deleted')
        self.assertIn(order_id, latest_log.details)
        self.assertIn('Deleted order', latest_log.details)

    def test_admin_deleting_cancelled_order_does_not_restore_stock(self):
        self.client.force_authenticate(user=self.user)
        create_response = self.client.post(
            '/api/orders',
            {
                'customer_id': self.user.id,
                'deliveryMethod': 'pickup',
                'items': [{
                    'id': self.product.id,
                    'quantity': 2,
                }],
            },
            format='json',
        )
        self.assertEqual(create_response.status_code, 201)
        order = Order.objects.get(id=create_response.json()['id'])
        order.status = 'Cancelled'
        order.save(update_fields=['status'])

        admin_user = User.objects.create_user(
            id='admin-delete-002',
            username='admin-delete-2@test.com',
            email='admin-delete-2@test.com',
            password='pass1234',
            role=User.ROLE_ADMIN,
        )
        self.client.force_authenticate(user=admin_user)
        delete_response = self.client.delete(f'/api/orders/{order.id}')
        self.assertEqual(delete_response.status_code, 204)

        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 8)

    def test_admin_deleting_non_cancelled_order_restores_points_and_coupon_usage(self):
        coupon = Coupon.objects.create(
            id='coupon-delete-restore-001',
            code='DELRESTORE',
            type='fixed',
            value=50,
            min_spend=0,
            usage_count=0,
            is_active=True,
            expiry_date=timezone.now() + timedelta(days=30)
        )
        self.user.points = 500
        self.user.save(update_fields=['points'])

        self.client.force_authenticate(user=self.user)
        create_response = self.client.post(
            '/api/orders',
            {
                'customer_id': self.user.id,
                'deliveryMethod': 'pickup',
                'couponCode': coupon.code,
                'pointsToRedeem': 120,
                'items': [{
                    'id': 'prod-001',
                    'quantity': 1
                }],
            },
            format='json',
        )
        self.assertEqual(create_response.status_code, 201)
        order_id = create_response.json()['id']

        coupon.refresh_from_db()
        self.user.refresh_from_db()
        self.assertEqual(coupon.usage_count, 1)
        self.assertEqual(self.user.points, 380)

        admin_user = User.objects.create_user(
            id='admin-delete-003',
            username='admin-delete-3@test.com',
            email='admin-delete-3@test.com',
            password='pass1234',
            role=User.ROLE_ADMIN,
        )
        self.client.force_authenticate(user=admin_user)
        delete_response = self.client.delete(f'/api/orders/{order_id}')
        self.assertEqual(delete_response.status_code, 204)

        coupon.refresh_from_db()
        self.user.refresh_from_db()
        self.assertEqual(coupon.usage_count, 0)
        self.assertEqual(self.user.points, 500)

    def test_admin_deleting_cancelled_order_does_not_restore_points_or_coupon_usage(self):
        coupon = Coupon.objects.create(
            id='coupon-delete-cancelled-001',
            code='DELCANCELLED',
            type='fixed',
            value=50,
            min_spend=0,
            usage_count=0,
            is_active=True,
            expiry_date=timezone.now() + timedelta(days=30)
        )
        self.user.points = 500
        self.user.save(update_fields=['points'])

        self.client.force_authenticate(user=self.user)
        create_response = self.client.post(
            '/api/orders',
            {
                'customer_id': self.user.id,
                'deliveryMethod': 'pickup',
                'couponCode': coupon.code,
                'pointsToRedeem': 120,
                'items': [{
                    'id': 'prod-001',
                    'quantity': 1
                }],
            },
            format='json',
        )
        self.assertEqual(create_response.status_code, 201)
        order = Order.objects.get(id=create_response.json()['id'])
        order.status = 'Cancelled'
        order.save(update_fields=['status'])

        admin_user = User.objects.create_user(
            id='admin-delete-004',
            username='admin-delete-4@test.com',
            email='admin-delete-4@test.com',
            password='pass1234',
            role=User.ROLE_ADMIN,
        )
        self.client.force_authenticate(user=admin_user)
        delete_response = self.client.delete(f'/api/orders/{order.id}')
        self.assertEqual(delete_response.status_code, 204)

        coupon.refresh_from_db()
        self.user.refresh_from_db()
        self.assertEqual(coupon.usage_count, 1)
        self.assertEqual(self.user.points, 380)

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

    def test_non_numeric_cart_total_is_rejected(self):
        url = reverse('validate_coupon')
        data = {'code': 'SAVE10', 'cartTotal': 'abc'}
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, 400)
        result = response.json()
        self.assertFalse(result['valid'])
        self.assertIn('Cart total must be a number', result['message'])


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
        self.other_staff = User.objects.create_user(
            id='staff-002',
            username='staff-2@test.com',
            email='staff-2@test.com',
            password='pass1234',
            name='Second Staff',
            role='staff'
        )
        self.admin_user = User.objects.create_user(
            id='admin-shift-001',
            username='admin-shift@test.com',
            email='admin-shift@test.com',
            password='pass1234',
            name='Shift Admin',
            role='admin'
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

    def test_current_shift_is_scoped_to_register(self):
        self.client.post(reverse('open_shift'), {'starting_cash': 1000, 'registerLabel': 'Register 1'}, format='json')
        self.client.post(reverse('open_shift'), {'starting_cash': 1500, 'registerLabel': 'Register 2'}, format='json')

        register_one_response = self.client.get(f"{reverse('current_shift')}?register=Register 1")
        self.assertEqual(register_one_response.status_code, 200)
        self.assertEqual(register_one_response.json()['register_label'], 'Register 1')

        register_two_response = self.client.get(f"{reverse('current_shift')}?register=Register 2")
        self.assertEqual(register_two_response.status_code, 200)
        self.assertEqual(register_two_response.json()['register_label'], 'Register 2')

    def test_staff_shift_list_only_returns_their_own_shifts(self):
        Shift.objects.create(id='shift-own-001', user=self.user, register_label='Register 1', starting_cash=1000, status='Open')
        Shift.objects.create(id='shift-other-001', user=self.other_staff, register_label='Register 2', starting_cash=1000, status='Open')

        response = self.client.get('/api/shifts')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        rows = payload.get('results', payload)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['user'], self.user.id)

    def test_admin_shift_list_returns_all_shifts(self):
        Shift.objects.create(id='shift-own-002', user=self.user, register_label='Register 1', starting_cash=1000, status='Open')
        Shift.objects.create(id='shift-other-002', user=self.other_staff, register_label='Register 2', starting_cash=1000, status='Open')

        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get('/api/shifts')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        rows = payload.get('results', payload)
        self.assertEqual(len(rows), 2)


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

    def test_me_patch_rejects_invalid_wishlist_shape(self):
        self.client.force_authenticate(user=self.customer_user)
        response = self.client.patch(
            '/api/me',
            {
                'wishlist': 'prod-001',
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Wishlist must be an array of product ids.', response.json().get('wishlist', []))

    def test_me_patch_rejects_non_string_wishlist_entries(self):
        self.client.force_authenticate(user=self.customer_user)
        response = self.client.patch(
            '/api/me',
            {
                'wishlist': ['prod-001', 123],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Wishlist must be an array of product ids.', response.json().get('wishlist', []))

    def test_me_patch_rejects_non_array_addresses(self):
        self.client.force_authenticate(user=self.customer_user)
        response = self.client.patch(
            '/api/me',
            {
                'addresses': {'address': '123 Bad Payload'},
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Addresses must be an array.', response.json().get('addresses', []))

    def test_me_patch_rejects_non_object_address_entry(self):
        self.client.force_authenticate(user=self.customer_user)
        response = self.client.patch(
            '/api/me',
            {
                'addresses': ['bad-entry'],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Each address must be an object.', response.json().get('addresses', []))

    def test_me_patch_rejects_address_without_address_line(self):
        self.client.force_authenticate(user=self.customer_user)
        response = self.client.patch(
            '/api/me',
            {
                'addresses': [
                    {
                        'city': 'Vientiane',
                        'state': 'Chanthabuly',
                    }
                ],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Each address must include an address line.', response.json().get('addresses', []))

    def test_me_patch_normalizes_multiple_default_addresses(self):
        self.client.force_authenticate(user=self.customer_user)
        response = self.client.patch(
            '/api/me',
            {
                'addresses': [
                    {
                        'address': '123 First St',
                        'city': 'Vientiane',
                        'state': 'Sisattanak',
                        'isDefaultShipping': True,
                        'isDefaultBilling': True,
                    },
                    {
                        'address': '456 Second St',
                        'city': 'Vientiane',
                        'state': 'Chanthabuly',
                        'isDefaultShipping': True,
                        'isDefaultBilling': True,
                    }
                ],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        payload = response.json()['user']['addresses']
        shipping_defaults = [address for address in payload if address['isDefaultShipping']]
        billing_defaults = [address for address in payload if address['isDefaultBilling']]
        self.assertEqual(len(shipping_defaults), 1)
        self.assertEqual(len(billing_defaults), 1)
        self.assertEqual(shipping_defaults[0]['address'], billing_defaults[0]['address'])
        self.assertIn(shipping_defaults[0]['address'], ['123 First St', '456 Second St'])
    def test_me_patch_deletes_addresses_omitted_from_payload(self):
        UserAddress.objects.create(
            id='addr-retain-001',
            user=self.customer_user,
            address='111 Retain Rd',
            city='Vientiane',
            district='Sisattanak',
            is_default_shipping=True,
        )
        removable = UserAddress.objects.create(
            id='addr-remove-001',
            user=self.customer_user,
            address='222 Remove Rd',
            city='Vientiane',
            district='Xaysetha',
            is_default_billing=True,
        )
        retained = self.customer_user.addresses.get(id='addr-retain-001')

        self.client.force_authenticate(user=self.customer_user)
        response = self.client.patch(
            '/api/me',
            {
                'addresses': [
                    {
                        'id': retained.id,
                        'address': '111 Retain Rd Updated',
                        'city': 'Vientiane',
                        'state': 'Sisattanak',
                        'isDefaultShipping': True,
                    }
                ],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertFalse(UserAddress.objects.filter(id=removable.id).exists())
        retained.refresh_from_db()
        self.assertEqual(retained.address, '111 Retain Rd Updated')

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

    def test_customers_requires_staff_or_admin(self):
        response = self.client.get(reverse('customers'))
        self.assertEqual(response.status_code, 401)

        self.client.force_authenticate(user=self.staff_user)
        response = self.client.get(reverse('customers'))
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get(reverse('customers'))
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.customer_user)
        response = self.client.get(reverse('customers'))
        self.assertEqual(response.status_code, 403)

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

    def test_staff_can_update_order_status_and_tracking_number_only(self):
        self.client.force_authenticate(user=self.staff_user)

        response = self.client.patch(
            f'/api/orders/{self.order.id}',
            {
                'status': 'Shipped',
                'trackingNumber': 'TRACK-12345',
            },
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'Shipped')
        self.assertEqual(self.order.trackingNumber, 'TRACK-12345')
        latest_log = AuditLog.objects.latest('timestamp')
        self.assertEqual(latest_log.action, 'orders.updated')
        self.assertIn(self.order.id, latest_log.details)
        self.assertIn('status: Pending -> Shipped', latest_log.details)
        self.assertIn('trackingNumber: None -> TRACK-12345', latest_log.details)

    def test_order_patch_rejects_invalid_status(self):
        self.client.force_authenticate(user=self.staff_user)

        response = self.client.patch(
            f'/api/orders/{self.order.id}',
            {
                'status': 'Refunded',
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Invalid order status.', response.json().get('status', []))

    def test_order_patch_rejects_immutable_fields(self):
        self.client.force_authenticate(user=self.admin_user)

        response = self.client.patch(
            f'/api/orders/{self.order.id}',
            {
                'total': 1,
                'discount': 999,
                'points_redeemed': 500,
                'customer_name': 'Tampered Name',
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('Only status and trackingNumber can be updated for orders.', response.json().get('detail', []))
        self.order.refresh_from_db()
        self.assertEqual(self.order.total, 1234)
        self.assertEqual(self.order.customer_name, 'Perm Customer')
        self.assertEqual(self.order.discount, 0)
        self.assertEqual(self.order.points_redeemed, 0)

    def test_order_patch_rejects_mixed_mutable_and_immutable_fields(self):
        self.client.force_authenticate(user=self.admin_user)

        response = self.client.patch(
            f'/api/orders/{self.order.id}',
            {
                'status': 'Shipped',
                'total': 1,
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn(
            'Only status and trackingNumber can be updated for orders. Unexpected fields: total.',
            response.json().get('detail', []),
        )
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'Pending')
        self.assertEqual(self.order.total, 1234)

    def test_cancelling_order_restores_stock_points_and_coupon_usage(self):
        coupon = Coupon.objects.create(
            id='coupon-cancel-restore-001',
            code='CANCELRESTORE',
            type='fixed',
            value=50,
            min_spend=0,
            usage_count=0,
            is_active=True,
            expiry_date=timezone.now() + timedelta(days=30)
        )
        self.customer_user.points = 500
        self.customer_user.save(update_fields=['points'])
        product = Product.objects.create(
            id='perm-product-cancel-001',
            name='Cancelable Product',
            price=500,
            stock=5,
            category='Electronics',
        )
        OrderItem.objects.create(
            order=self.order,
            product=product,
            name='Cancelable Product',
            price=500,
            quantity=2,
        )
        product.stock = 3
        product.save(update_fields=['stock'])
        self.order.customer = self.customer_user
        self.order.discount = 50
        self.order.points_redeemed = 120
        self.order.couponCode = coupon.code
        self.order.save(update_fields=['customer', 'discount', 'points_redeemed', 'couponCode'])
        coupon.usage_count = 1
        coupon.save(update_fields=['usage_count'])
        self.customer_user.points = 380
        self.customer_user.save(update_fields=['points'])

        self.client.force_authenticate(user=self.staff_user)
        response = self.client.patch(
            f'/api/orders/{self.order.id}',
            {
                'status': 'Cancelled',
            },
            format='json',
        )
        self.assertEqual(response.status_code, 200)

        self.order.refresh_from_db()
        product.refresh_from_db()
        coupon.refresh_from_db()
        self.customer_user.refresh_from_db()
        self.assertEqual(self.order.status, 'Cancelled')
        self.assertEqual(product.stock, 5)
        self.assertEqual(coupon.usage_count, 0)
        self.assertEqual(self.customer_user.points, 500)
        latest_log = AuditLog.objects.latest('timestamp')
        self.assertEqual(latest_log.action, 'orders.updated')
        self.assertIn(self.order.id, latest_log.details)
        self.assertIn('status: Pending -> Cancelled', latest_log.details)

    def test_cancelling_order_twice_does_not_restore_twice(self):
        self.order.customer = self.customer_user
        self.order.points_redeemed = 100
        self.order.save(update_fields=['customer', 'points_redeemed'])
        self.customer_user.points = 200
        self.customer_user.save(update_fields=['points'])
        product = Product.objects.create(
            id='perm-product-cancel-002',
            name='Cancelable Product Twice',
            price=300,
            stock=1,
            category='Electronics',
        )
        OrderItem.objects.create(
            order=self.order,
            product=product,
            name='Cancelable Product Twice',
            price=300,
            quantity=1,
        )

        self.client.force_authenticate(user=self.admin_user)
        first_response = self.client.patch(
            f'/api/orders/{self.order.id}',
            {'status': 'Cancelled'},
            format='json',
        )
        self.assertEqual(first_response.status_code, 200)
        second_response = self.client.patch(
            f'/api/orders/{self.order.id}',
            {'status': 'Cancelled'},
            format='json',
        )
        self.assertEqual(second_response.status_code, 200)

        self.order.refresh_from_db()
        product.refresh_from_db()
        self.customer_user.refresh_from_db()
        self.assertEqual(self.order.status, 'Cancelled')
        self.assertEqual(product.stock, 2)
        self.assertEqual(self.customer_user.points, 300)

    def test_order_patch_rejects_transition_from_cancelled_to_processing(self):
        self.order.status = 'Cancelled'
        self.order.save(update_fields=['status'])
        self.client.force_authenticate(user=self.admin_user)

        response = self.client.patch(
            f'/api/orders/{self.order.id}',
            {'status': 'Processing'},
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn(
            'Cannot change order status from Cancelled to Processing.',
            response.json().get('status', []),
        )

    def test_order_patch_rejects_transition_from_delivered_to_pending(self):
        self.order.status = 'Delivered'
        self.order.save(update_fields=['status'])
        self.client.force_authenticate(user=self.staff_user)

        response = self.client.patch(
            f'/api/orders/{self.order.id}',
            {'status': 'Pending'},
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn(
            'Cannot change order status from Delivered to Pending.',
            response.json().get('status', []),
        )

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

    def test_offline_conflict_history_requires_staff_or_admin(self):
        response = self.client.get('/api/offline-conflicts/history?order_id=OFF-1')
        self.assertEqual(response.status_code, 401)

        self.client.force_authenticate(user=self.customer_user)
        response = self.client.get('/api/offline-conflicts/history?order_id=OFF-1')
        self.assertEqual(response.status_code, 403)

    def test_staff_can_create_and_list_offline_conflict_history(self):
        self.client.force_authenticate(user=self.staff_user)
        create_response = self.client.post(
            '/api/offline-conflicts/history',
            {
                'orderId': 'OFF-CONFLICT-001',
                'conflictId': 'OFF-CONFLICT-001',
                'actionType': 'remap',
                'registerLabel': 'Register 1',
                'serialNumbers': ['SERIAL-NEW-001'],
                'notes': 'Mapped replacement serial after stock check',
            },
            format='json',
        )
        self.assertEqual(create_response.status_code, 201)
        self.assertEqual(create_response.json()['action'], 'pos.offline_conflicts.remap')
        self.assertEqual(create_response.json()['userName'], 'Perm Staff')

        list_response = self.client.get('/api/offline-conflicts/history?order_id=OFF-CONFLICT-001')
        self.assertEqual(list_response.status_code, 200)
        rows = list_response.json()
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['action'], 'pos.offline_conflicts.remap')
        self.assertIn('SERIAL-NEW-001', rows[0]['details'])

    def test_offline_conflict_history_only_returns_conflict_actions(self):
        AuditLog.objects.create(
            user=self.admin_user,
            action='settings.updated',
            details='Updated setting "enableCOD".',
            ip_address='127.0.0.1',
        )
        AuditLog.objects.create(
            user=self.admin_user,
            action='pos.offline_conflicts.retry',
            details='Retried offline conflict order "OFF-CONFLICT-002". Register: Register 2.',
            ip_address='127.0.0.1',
        )
        self.client.force_authenticate(user=self.admin_user)

        response = self.client.get('/api/offline-conflicts/history?order_id=OFF-CONFLICT-002')
        self.assertEqual(response.status_code, 200)
        rows = response.json()
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['action'], 'pos.offline_conflicts.retry')

    def test_offline_conflict_history_supports_filters_and_export(self):
        AuditLog.objects.create(
            user=self.admin_user,
            action='pos.offline_conflicts.retry',
            details='Retried offline conflict order "OFF-CONFLICT-010". Register: Register 1.',
            ip_address='127.0.0.1',
        )
        AuditLog.objects.create(
            user=self.staff_user,
            action='pos.offline_conflicts.remap',
            details='Remapped serials for offline conflict order "OFF-CONFLICT-011". Register: Register 2. Serials: SER-NEW-001.',
            ip_address='127.0.0.1',
        )
        self.client.force_authenticate(user=self.admin_user)

        response = self.client.get('/api/offline-conflicts/history?action_type=remap&actor=perm-staff@test.com')
        self.assertEqual(response.status_code, 200)
        rows = response.json()
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['action'], 'pos.offline_conflicts.remap')

        response = self.client.get('/api/offline-conflicts/history?search=SER-NEW-001&export_format=json')
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response['Content-Type'].startswith('application/json'))
        self.assertIn('attachment; filename="offline-conflict-history-', response['Content-Disposition'])
        payload = json.loads(response.content.decode('utf-8'))
        self.assertEqual(len(payload), 1)

        response = self.client.get('/api/offline-conflicts/history?action_type=retry&export_format=csv')
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response['Content-Type'].startswith('text/csv'))
        self.assertIn('attachment; filename="offline-conflict-history-', response['Content-Disposition'])
        self.assertIn('pos.offline_conflicts.retry', response.content.decode('utf-8'))

    def test_offline_conflict_history_supports_date_range_filters(self):
        older_log = AuditLog.objects.create(
            user=self.admin_user,
            action='pos.offline_conflicts.retry',
            details='Retried offline conflict order "OFF-CONFLICT-020". Register: Register 1.',
            ip_address='127.0.0.1',
        )
        newer_log = AuditLog.objects.create(
            user=self.admin_user,
            action='pos.offline_conflicts.cancel',
            details='Cancelled offline conflict order "OFF-CONFLICT-021". Register: Register 2.',
            ip_address='127.0.0.1',
        )
        AuditLog.objects.filter(id=older_log.id).update(
            timestamp=timezone.now() - timedelta(days=10)
        )
        AuditLog.objects.filter(id=newer_log.id).update(
            timestamp=timezone.now() - timedelta(days=1)
        )
        self.client.force_authenticate(user=self.admin_user)

        date_from = (timezone.now() - timedelta(days=3)).date().isoformat()
        date_to = timezone.now().date().isoformat()
        response = self.client.get(f'/api/offline-conflicts/history?date_from={date_from}&date_to={date_to}')
        self.assertEqual(response.status_code, 200)
        rows = response.json()
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['action'], 'pos.offline_conflicts.cancel')

    def test_offline_conflict_analytics_returns_aggregates_and_trend(self):
        retry_log = AuditLog.objects.create(
            user=self.admin_user,
            action='pos.offline_conflicts.retry',
            details='Retried offline conflict order "OFF-CONFLICT-030". Register: Register 1.',
            ip_address='127.0.0.1',
        )
        remap_log = AuditLog.objects.create(
            user=self.staff_user,
            action='pos.offline_conflicts.remap',
            details='Remapped serials for offline conflict order "OFF-CONFLICT-031". Register: Register 2. Serials: SER-NEW-009.',
            ip_address='127.0.0.1',
        )
        cancel_log = AuditLog.objects.create(
            user=self.admin_user,
            action='pos.offline_conflicts.cancel',
            details='Cancelled offline conflict order "OFF-CONFLICT-032". Register: Register 2.',
            ip_address='127.0.0.1',
        )
        AuditLog.objects.filter(id=retry_log.id).update(timestamp=timezone.now() - timedelta(days=2))
        AuditLog.objects.filter(id=remap_log.id).update(timestamp=timezone.now() - timedelta(days=1))
        AuditLog.objects.filter(id=cancel_log.id).update(timestamp=timezone.now() - timedelta(days=1))

        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get('/api/analytics/offline-conflicts')
        self.assertEqual(response.status_code, 200)
        payload = response.json()['data']
        self.assertEqual(payload['total'], 3)
        self.assertEqual(payload['retryCount'], 1)
        self.assertEqual(payload['remapCount'], 1)
        self.assertEqual(payload['cancelCount'], 1)
        self.assertEqual(payload['remapRate'], 33)
        self.assertEqual(payload['topRegister']['label'], 'Register 2')
        self.assertGreaterEqual(len(payload['trend']), 2)







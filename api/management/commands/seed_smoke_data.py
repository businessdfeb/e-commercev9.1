from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

import json

from api.models import Coupon, Setting, User


DEFAULT_SETTINGS = {
    "storeName": "ProStore Vientiane",
    "storeEmail": "contact@prostore.la",
    "storeAddress": "123 Commerce Ave, Digital District, Vientiane, Laos",
    "currency": "LAK",
    "timezone": "Asia/Vientiane",
    "taxRate": 7,
    "language": "en",
    "theme": "light",
    "enableGuestCheckout": True,
    "requirePhoneVerification": False,
    "pointsPerCurrency": 1,
    "enableStripe": True,
    "enablePayPal": False,
    "enableCOD": True,
    "flatRateShipping": 15000,
    "freeShippingThreshold": 500000,
    "orderConfirmationEmail": True,
    "shippingUpdatesEmail": True,
    "smsNotifications": False,
    "require2FAForAdmins": True,
    "sessionTimeout": 30,
    "stockAlertThreshold": 10,
}

DEFAULT_SLIDES = [
    {
        "id": 1,
        "image": "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80",
        "title": "Summer Sale 2026",
        "subtitle": "ลดสูงสุด 50% สินค้าแฟชั่นรับลมร้อน",
        "description": "พบกับคอลเลคชั่นฤดูร้อนใหม่ล่าสุด พร้อมโปรโมชั่นพิเศษสำหรับสมาชิก",
        "cta": "Shop Now",
        "color": "from-orange-600 to-red-600",
    },
]

DEFAULT_NEWS = [
    {"id": 1, "content": "🔥 Summer Sale ลดสูงสุด 50%!", "active": True},
]


class Command(BaseCommand):
    help = "Seed idempotent smoke-test users and coupon data for Playwright."

    def handle(self, *args, **options):
        for key, value in DEFAULT_SETTINGS.items():
            Setting.objects.get_or_create(key=key, defaults={'value': json.dumps(value)})
        Setting.objects.get_or_create(key='marketing_slides', defaults={'value': json.dumps(DEFAULT_SLIDES)})
        Setting.objects.get_or_create(key='marketing_news', defaults={'value': json.dumps(DEFAULT_NEWS)})

        admin_defaults = {
            'username': 'smoke_admin@test.com',
            'name': 'Smoke Admin',
            'role': User.ROLE_ADMIN,
            'is_staff': True,
        }
        staff_defaults = {
            'username': 'smoke_staff@test.com',
            'name': 'Smoke Staff',
            'role': User.ROLE_STAFF,
            'is_staff': True,
        }

        admin_user, _ = User.objects.get_or_create(
            email='smoke_admin@test.com',
            defaults={
                'id': 'smoke-admin-001',
                **admin_defaults,
            },
        )
        for key, value in admin_defaults.items():
            setattr(admin_user, key, value)
        admin_user.set_password('pass1234')
        admin_user.save()

        staff_user, _ = User.objects.get_or_create(
            email='smoke_staff@test.com',
            defaults={
                'id': 'smoke-staff-001',
                **staff_defaults,
            },
        )
        for key, value in staff_defaults.items():
            setattr(staff_user, key, value)
        staff_user.set_password('pass1234')
        staff_user.save()

        coupon, _ = Coupon.objects.get_or_create(
            code='SMOKE25',
            defaults={
                'id': 'smoke-coupon-001',
                'type': 'percentage',
                'value': 25,
                'min_spend': 0,
                'usage_count': 0,
                'is_active': True,
                'expiry_date': timezone.now() + timedelta(days=365),
            },
        )
        coupon.type = 'percentage'
        coupon.value = 25
        coupon.min_spend = 0
        coupon.is_active = True
        coupon.expiry_date = timezone.now() + timedelta(days=365)
        coupon.save()

        self.stdout.write(self.style.SUCCESS('Smoke data seeded successfully.'))

import json

from django.db import migrations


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
    {
        "id": 2,
        "image": "https://images.unsplash.com/photo-1550009158-9ebf69173e03?ixlib=rb-4.0.3&auto=format&fit=crop&w=2001&q=80",
        "title": "New Tech Arrivals",
        "subtitle": "อัปเกรดชีวิตด้วยแกดเจ็ตล้ำสมัยล่าสุด",
        "description": "สินค้าไอทีและอุปกรณ์เสริมรุ่นใหม่ล่าสุด วางจำหน่ายแล้ววันนี้",
        "cta": "View New Arrivals",
        "color": "from-blue-600 to-indigo-600",
    },
    {
        "id": 3,
        "image": "https://images.unsplash.com/photo-1556228453-efd6c1ff04f6?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80",
        "title": "Home & Living",
        "subtitle": "แต่งบ้านในฝัน เริ่มต้นเพียง 990 บาท",
        "description": "เฟอร์นิเจอร์และของแต่งบ้านดีไซน์สวย คุณภาพดี ราคาเข้าถึงง่าย",
        "cta": "Shop Home",
        "color": "from-emerald-600 to-teal-600",
    },
]

DEFAULT_NEWS = [
    {"id": 1, "content": "🔥 Summer Sale ลดสูงสุด 50%!", "active": True},
    {"id": 2, "content": "🚚 ส่งฟรีเมื่อช้อปครบ 1,000 บาท", "active": True},
    {"id": 3, "content": "🆕 คอลเลคชั่นใหม่เข้าแล้ว! ช้อปเลย", "active": True},
]


def seed_marketing_settings(apps, schema_editor):
    Setting = apps.get_model("api", "Setting")
    defaults = {
        "marketing_slides": DEFAULT_SLIDES,
        "marketing_news": DEFAULT_NEWS,
    }

    for key, value in defaults.items():
        Setting.objects.get_or_create(
            key=key,
            defaults={"value": json.dumps(value)},
        )


def unseed_marketing_settings(apps, schema_editor):
    Setting = apps.get_model("api", "Setting")
    Setting.objects.filter(key__in=["marketing_slides", "marketing_news"]).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("api", "0005_alter_user_role"),
    ]

    operations = [
        migrations.RunPython(seed_marketing_settings, unseed_marketing_settings),
    ]

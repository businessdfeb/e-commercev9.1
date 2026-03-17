import json

from django.db import migrations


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
    "opoHandle": "@prostore_laos",
    "opoBio": "Leading Premium Electronics & Lifestyle Shop in Vientiane, Laos. High-quality gadgets and expert service.",
    "opoKeywords": ["Electronics Laos", "Vientiane Gadgets", "Premium Tech Laos"],
    "facebookUrl": "https://facebook.com/prostore.laos",
    "instagramUrl": "https://instagram.com/prostore.laos",
    "tiktokUrl": "https://tiktok.com/@prostore.laos",
    "youtubeUrl": "https://youtube.com/prostorelaos",
    "linkedinUrl": "https://linkedin.com/company/prostore-laos",
    "aboutMeUrl": "https://about.me/prostore.laos",
}


def seed_storefront_settings(apps, schema_editor):
    Setting = apps.get_model("api", "Setting")

    for key, value in DEFAULT_SETTINGS.items():
        Setting.objects.get_or_create(
            key=key,
            defaults={"value": json.dumps(value)},
        )


def unseed_storefront_settings(apps, schema_editor):
    Setting = apps.get_model("api", "Setting")
    Setting.objects.filter(key__in=list(DEFAULT_SETTINGS.keys())).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("api", "0006_seed_marketing_settings"),
    ]

    operations = [
        migrations.RunPython(seed_storefront_settings, unseed_storefront_settings),
    ]

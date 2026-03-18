from django.db import migrations, models


def copy_existing_default_flags(apps, schema_editor):
    UserAddress = apps.get_model('api', 'UserAddress')
    UserAddress.objects.filter(is_default=True).update(
        is_default_shipping=True,
        is_default_billing=True,
    )


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0009_user_wishlist'),
    ]

    operations = [
        migrations.AddField(
            model_name='useraddress',
            name='is_default_shipping',
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name='useraddress',
            name='is_default_billing',
            field=models.BooleanField(default=False),
        ),
        migrations.RunPython(copy_existing_default_flags, migrations.RunPython.noop),
    ]

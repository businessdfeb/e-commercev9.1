from django.db import migrations, models
import uuid


def seed_tracking_tokens(apps, schema_editor):
    Order = apps.get_model('api', 'Order')
    for order in Order.objects.filter(tracking_access_token__isnull=True):
        order.tracking_access_token = uuid.uuid4().hex
        order.save(update_fields=['tracking_access_token'])


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0007_seed_storefront_settings'),
    ]

    operations = [
        migrations.AddField(
            model_name='order',
            name='tracking_access_token',
            field=models.CharField(blank=True, db_index=True, max_length=64, null=True, unique=True),
        ),
        migrations.RunPython(seed_tracking_tokens, migrations.RunPython.noop),
    ]

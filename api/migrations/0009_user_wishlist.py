from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0008_order_tracking_access_token'),
    ]

    operations = [
        migrations.AddField(
            model_name='user',
            name='wishlist',
            field=models.TextField(blank=True, default='[]'),
        ),
    ]

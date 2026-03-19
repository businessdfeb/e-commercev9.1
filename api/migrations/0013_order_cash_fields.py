from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0012_shift_register_label'),
    ]

    operations = [
        migrations.AddField(
            model_name='order',
            name='cash_tendered',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='order',
            name='change_due',
            field=models.FloatField(blank=True, null=True),
        ),
    ]

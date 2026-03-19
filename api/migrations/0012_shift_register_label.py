from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0011_alter_batch_options_alter_category_options_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='shift',
            name='register_label',
            field=models.CharField(blank=True, max_length=100, null=True),
        ),
    ]

import os
import sys

sys.path.append(os.path.dirname(os.path.dirname(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ecommerce_backend.settings')

import django

django.setup()

from api.models import Order

qs = Order.objects.datetimes('date', 'year')
print('SQL:', qs.query)
try:
    list(qs)
except Exception as e:
    import traceback
    traceback.print_exc()

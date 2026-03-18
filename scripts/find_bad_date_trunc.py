import os
import sys

sys.path.append(os.path.dirname(os.path.dirname(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ecommerce_backend.settings')

import django

django.setup()

from api.models import Order
from django.db.backends.sqlite3._functions import _sqlite_datetime_trunc


def test_value(val):
    try:
        return _sqlite_datetime_trunc('year', val, 'UTC', 'UTC')
    except Exception as e:
        return f'EXCEPTION: {type(e).__name__}: {e}'


orders = Order.objects.values_list('id', 'date')

for oid, date in orders:
    result = test_value(date)
    if isinstance(result, str) and result.startswith('EXCEPTION'):
        print('bad', oid, date, result)
        break

print('done')

import os
import sys

sys.path.append(os.path.dirname(os.path.dirname(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ecommerce_backend.settings')

import django

django.setup()

from api.models import Order
from django.db.backends.sqlite3 import _functions
from django.db import connection

print('Counting orders:', Order.objects.count())

# Wrap the user-defined sqlite function to see what input triggers the crash.
_real = _functions._sqlite_datetime_trunc

def wrapped(lookup_type, dt, tzname, conn_tzname):
    try:
        return _real(lookup_type, dt, tzname, conn_tzname)
    except Exception:
        import traceback

        print('WRAPPED CALL: lookup_type=%r dt=%r tzname=%r conn_tzname=%r' % (lookup_type, dt, tzname, conn_tzname))
        traceback.print_exc()
        raise

connection.ensure_connection()
connection.connection.create_function('django_datetime_trunc', 4, wrapped, deterministic=True)

try:
    years = list(Order.objects.datetimes('date', 'year'))
    print('Years:', years)
except Exception as e:
    import traceback
    traceback.print_exc()

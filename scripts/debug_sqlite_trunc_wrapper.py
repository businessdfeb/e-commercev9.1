import os
import sys

sys.path.append(os.path.dirname(os.path.dirname(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ecommerce_backend.settings')

import django

django.setup()

from django.db import connection
from django.db.backends.sqlite3 import _functions

# Create a wrapper around the real trunc function to log arguments and exceptions.
_real = _functions._sqlite_datetime_trunc


def wrapped(*args, **kwargs):
    try:
        return _real(*args, **kwargs)
    except Exception as e:
        print('---- Wrapped django_datetime_trunc called with ----')
        print('args:', args)
        print('kwargs:', kwargs)
        raise

# Re-register functions on the current connection.
connection.ensure_connection()
conn = connection.connection
_functions.register(conn)
conn.create_function('django_datetime_trunc', 4, wrapped, deterministic=True)

sql = 'SELECT DISTINCT django_datetime_trunc(year, "api_order"."date", UTC, UTC) AS "datetimefield" FROM "api_order" WHERE "api_order"."date" IS NOT NULL ORDER BY 1 ASC'
print('running SQL')
try:
    with connection.cursor() as cursor:
        cursor.execute(sql)
        print('result', cursor.fetchall()[:10])
except Exception as e:
    import traceback
    traceback.print_exc()

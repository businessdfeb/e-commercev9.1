import os, sys

sys.path.append(os.path.dirname(os.path.dirname(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ecommerce_backend.settings')

import django

django.setup()
from django.db import connection

sql = 'SELECT DISTINCT django_datetime_trunc(?, "api_order"."date", ?, ?) AS "datetimefield" FROM "api_order" WHERE "api_order"."date" IS NOT NULL ORDER BY 1 ASC'
params = ('year', 'UTC', 'UTC')
print('running SQL with params', params)
try:
    with connection.cursor() as cursor:
        cursor.execute(sql, params)
        print('rows', cursor.fetchall()[:5])
except Exception as e:
    import traceback
    traceback.print_exc()

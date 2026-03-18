import os, sys
sys.path.append(os.path.dirname(os.path.dirname(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ecommerce_backend.settings')
import django

django.setup()
from django.db import connection

sql = 'SELECT DISTINCT django_datetime_trunc(year, "api_order"."date", UTC, UTC) AS "datetimefield" FROM "api_order" WHERE "api_order"."date" IS NOT NULL ORDER BY 1 ASC'
print('SQL:', sql)
with connection.cursor() as cursor:
    try:
        cursor.execute(sql)
        print('rows:', cursor.fetchall()[:5])
    except Exception as e:
        import traceback
        traceback.print_exc()

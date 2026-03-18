import sqlite3
from django.db.backends.sqlite3 import _functions

# create a fresh sqlite connection to avoid Django wrappers
conn = sqlite3.connect('db.sqlite3')

# register default django sqlite functions
_functions.register(conn)

# wrap the datetime trunc function to print when called
_real = _functions._sqlite_datetime_trunc

def wrapped(lookup_type, dt, tzname, conn_tzname):
    try:
        return _real(lookup_type, dt, tzname, conn_tzname)
    except Exception as e:
        import traceback

        print('WRAPPED CALL: lookup_type=%r dt=%r tzname=%r conn_tzname=%r' % (lookup_type, dt, tzname, conn_tzname))
        traceback.print_exc()
        raise

conn.create_function('django_datetime_trunc', 4, wrapped, deterministic=True)

cur = conn.cursor()
try:
    cur.execute('SELECT DISTINCT django_datetime_trunc(?, "api_order"."date", ?, ?) AS "datetimefield" FROM "api_order" WHERE "api_order"."date" IS NOT NULL ORDER BY 1 ASC', ('year', 'UTC', 'UTC'))
    print(cur.fetchall()[:5])
except Exception as e:
    import traceback
    traceback.print_exc()
finally:
    conn.close()

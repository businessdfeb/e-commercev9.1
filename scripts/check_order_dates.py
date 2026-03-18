import sqlite3
from datetime import datetime

con = sqlite3.connect('db.sqlite3')
cur = con.cursor()
cur.execute('SELECT id, date FROM api_order')
rows = cur.fetchall()
print('Total orders:', len(rows))

invalid = []
for oid, date_val in rows:
    if date_val is None:
        invalid.append((oid, date_val, 'None'))
        continue
    try:
        # sqlite stores as text; try parsing common Django ISO format
        datetime.fromisoformat(date_val)
    except Exception as e:
        invalid.append((oid, date_val, str(e)))

print('Invalid date rows:', len(invalid))
for r in invalid[:20]:
    print(r)

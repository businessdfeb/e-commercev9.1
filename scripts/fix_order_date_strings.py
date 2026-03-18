import os
import sys

sys.path.append(os.path.dirname(os.path.dirname(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ecommerce_backend.settings')

import sqlite3

con = sqlite3.connect('db.sqlite3')
cur = con.cursor()
cur.execute("SELECT id, date FROM api_order WHERE date IS NOT NULL AND instr(date, ' ') = 0")
rows = cur.fetchall()
print('Found', len(rows), 'orders with date-only values')

for oid, date_str in rows:
    # Convert 'YYYY-MM-DD' -> 'YYYY-MM-DD 00:00:00'
    new_date = f"{date_str} 00:00:00"
    cur.execute("UPDATE api_order SET date = ? WHERE id = ?", (new_date, oid))
    print('Updated', oid, '->', new_date)

con.commit()
con.close()
print('Done')

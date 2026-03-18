import sqlite3

con = sqlite3.connect('db.sqlite3')
cur = con.cursor()
for oid, date in cur.execute('SELECT id, date FROM api_order ORDER BY id LIMIT 20'):
    print(oid, date)

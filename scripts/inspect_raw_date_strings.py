import sqlite3

con = sqlite3.connect('db.sqlite3')
cur = con.cursor()

cur.execute('SELECT id, date FROM api_order')
for oid, date_val in cur.fetchall():
    if isinstance(date_val, str) and ' ' not in date_val:
        print('string date', oid, repr(date_val))
    elif isinstance(date_val, str) and date_val.endswith(' 00:00:00'):
        print('datetime string with midnight', oid, repr(date_val))
    elif isinstance(date_val, str):
        # for some reason, it might still be string
        pass

con.close()

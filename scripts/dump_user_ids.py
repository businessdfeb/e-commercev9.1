import sqlite3

con = sqlite3.connect('db.sqlite3')
cur = con.cursor()
for row in cur.execute('SELECT id, username FROM api_user'):
    print(row)

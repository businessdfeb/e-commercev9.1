import sqlite3

con = sqlite3.connect('db.sqlite3')
cur = con.cursor()
try:
    cur.execute("SELECT strftime('%Y', date) FROM api_order LIMIT 5")
    print(cur.fetchall())
except Exception as e:
    import traceback
    traceback.print_exc()

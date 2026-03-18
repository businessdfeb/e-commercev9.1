import sqlite3

con = sqlite3.connect('db.sqlite3')
cur = con.cursor()
print('Tables containing "user":')
for row in cur.execute("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE '%user%';"):
    print(row[0])

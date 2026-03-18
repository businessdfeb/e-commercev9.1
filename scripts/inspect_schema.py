import sqlite3
from pprint import pprint

con = sqlite3.connect('db.sqlite3')
cur = con.cursor()
print('api_user schema:')
pprint(list(cur.execute('PRAGMA table_info("api_user")')))

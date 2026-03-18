import sqlite3

# mimic Django's sqlite backend behavior for datetime parsing
con = sqlite3.connect('db.sqlite3', detect_types=sqlite3.PARSE_DECLTYPES | sqlite3.PARSE_COLNAMES)
cur = con.cursor()
try:
    cur.execute('SELECT id, date FROM api_order')
    rows = cur.fetchmany(5)
    print('first rows:', rows)
except Exception as e:
    import traceback
    traceback.print_exc()

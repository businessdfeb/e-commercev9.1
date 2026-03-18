import os
import sys
import uuid

# Ensure project root is on sys.path when running from the scripts/ directory.
sys.path.append(os.path.dirname(os.path.dirname(__file__)))

# Configure Django settings for standalone scripts.
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ecommerce_backend.settings')

import django

django.setup()

from django.db import connection


def generate_prefixed_id(prefix: str) -> str:
    return f"{prefix}{uuid.uuid4().hex[:8].upper()}"


def main():
    cursor = connection.cursor()

    cursor.execute("SELECT id, username FROM api_user WHERE id = '' OR id IS NULL")
    rows = cursor.fetchall()
    if not rows:
        print('No users with empty id found.')
        return

    for old_id, username in rows:
        new_id = generate_prefixed_id('USR-')
        print(f"Updating user {username!r}: {old_id!r} -> {new_id!r}")

        # Update the user primary key
        cursor.execute("UPDATE api_user SET id = %s WHERE id = %s", [new_id, old_id])

        # Update FK references to this user
        for table, col in [
            ('api_useraddress', 'user_id'),
            ('api_order', 'customer_id'),
            ('api_staffdetail', 'user_id'),
            ('api_shift', 'user_id'),
            ('api_auditlog', 'user_id'),
            ('api_user_groups', 'user_id'),
            ('api_user_user_permissions', 'user_id'),
        ]:
            cursor.execute(f"UPDATE {table} SET {col} = %s WHERE {col} = %s", [new_id, old_id])

    connection.commit()
    print('Update complete.')


if __name__ == '__main__':
    main()

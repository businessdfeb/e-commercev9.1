import os
import sys

sys.path.append(os.path.dirname(os.path.dirname(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ecommerce_backend.settings')

import django

django.setup()

from django.test import Client
from django.contrib.auth import get_user_model

User = get_user_model()

# Ensure there's a superuser we can log in as
su, created = User.objects.get_or_create(
    username='debug_admin',
    defaults={'email': 'debug_admin@example.com', 'is_superuser': True, 'is_staff': True},
)
if created:
    su.set_password('debugpass')
    su.save()

c = Client()
logged_in = c.login(username='debug_admin', password='debugpass')
print('Logged in:', logged_in)

try:
    response = c.get('/admin/api/order/')
    print('Status code:', response.status_code)
    print(response.content.decode(errors='replace')[:2000])
except Exception as e:
    import traceback
    traceback.print_exc()

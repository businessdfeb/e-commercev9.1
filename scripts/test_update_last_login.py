import django
import os
import sys

# Ensure project root is on sys.path when running from the scripts/ directory.
sys.path.append(os.path.dirname(os.path.dirname(__file__)))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ecommerce_backend.settings')
django.setup()

from django.contrib.auth import get_user_model
from django.utils import timezone
from django.db import transaction
from django.db.models import F

User = get_user_model()
user = User.objects.first()
print('Using user:', user)
print('PK:', user.pk, 'id:', user.id)
print('Current last_login:', user.last_login)

from django.contrib.auth.models import update_last_login

try:
    update_last_login(None, user)
    print('Updated last_login to', user.last_login)
except Exception as e:
    print('Exception', type(e), e)
    import traceback; traceback.print_exc()

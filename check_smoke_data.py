import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ecommerce_backend.settings')
django.setup()

from api.models import User, Product

admin_exists = User.objects.filter(email='smoke_admin@test.com').exists()
print(f"Admin user exists: {admin_exists}")

products_with_stock = Product.objects.filter(stock__gte=2)
print(f"Products with stock >= 2: {products_with_stock.count()}")
for p in products_with_stock[:3]:
    print(f" - {p.name} (stock: {p.stock}, price: {p.price})")

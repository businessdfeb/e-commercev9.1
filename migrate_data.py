import os
import django
import sqlite3
import json

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ecommerce_backend.settings')
django.setup()

from django.contrib.auth.hashers import make_password
from api.models import (
    User, Product, Category, ProductVariant, ProductImage, StaffDetail, Shift,
    Order, OrderItem, Coupon, UserAddress, Setting, KnowledgeBase, FlashSale,
    DeliveryZone, Batch, RawMaterial, TranslationAudit, Integration, AuditLog
)

def migrate():
    conn = sqlite3.connect('ecommerce.db')
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    # 1. Users
    print("Migrating users...")
    users = cursor.execute("SELECT * FROM users").fetchall()
    for u in users:
        try:
            # We map email to username since Django requires username
            User.objects.create(
                id=u['id'],
                username=u['email'] if u['email'] else u['id'],
                email=u['email'] or '',
                password=u['password'], # old hash (may not be compatible with Django auth out-of-the-box without custom hasher)
                role=u['role'],
                phone=u['phone'],
                points=u['points'],
                name=u['name']
            )
        except Exception as e:
            print(f"Error migrating user {u['id']}: {e}")

    # 2. Categories
    print("Migrating categories...")
    try:
        categories = cursor.execute("SELECT * FROM categories").fetchall()
        for c in categories:
            Category.objects.create(
                id=c['id'], name=c['name'], slug=c['slug'],
                parent_id=c['parent_id'], description=c['description'], image=c['image']
            )
    except sqlite3.OperationalError:
        pass # Table might not exist or be empty

    # 3. Products
    print("Migrating products...")
    products = cursor.execute("SELECT * FROM products").fetchall()
    for p in products:
        d = dict(p)
        Product.objects.create(**d)

    # 4. Product Variants
    print("Migrating variants...")
    variants = cursor.execute("SELECT * FROM product_variants").fetchall()
    for v in variants:
        try:
            prod = Product.objects.get(id=v['product_id'])
            ProductVariant.objects.create(
                id=v['id'], product=prod, name=v['name'], value=v['value'],
                price_modifier=v['price_modifier'], stock=v['stock'], sku=v['sku']
            )
        except Exception as e:
            print(f"Error variant {v['id']}: {e}")

    # 5. Product Images
    print("Migrating images...")
    images = cursor.execute("SELECT * FROM product_images").fetchall()
    for img in images:
        try:
            prod = Product.objects.get(id=img['product_id'])
            ProductImage.objects.create(
                id=img['id'], product=prod, url=img['url'], alt_text=img['alt_text'], is_primary=img['is_primary']
            )
        except Exception:
            pass

    # 6. Orders
    print("Migrating orders...")
    orders = cursor.execute("SELECT * FROM orders").fetchall()
    for o in orders:
        d = dict(o)
        Order.objects.create(**d)

    # 7. Order Items
    print("Migrating order items...")
    order_items = cursor.execute("SELECT * FROM order_items").fetchall()
    for oi in order_items:
        d = dict(oi)
        d.pop('id', None) # allow auto increment
        try:
            order = Order.objects.get(id=d['order_id'])
            d.pop('order_id')
            OrderItem.objects.create(order=order, **d)
        except Exception:
            pass

    # 8. Staff Details
    print("Migrating staff details...")
    staffs = cursor.execute("SELECT * FROM staff_details").fetchall()
    for s in staffs:
        try:
            u = User.objects.get(id=s['user_id'])
            d = dict(s)
            d.pop('user_id')
            StaffDetail.objects.create(user=u, **d)
        except Exception:
            pass

    # 9. Shifts
    try:
        shifts = cursor.execute("SELECT * FROM shifts").fetchall()
        for s in shifts:
            d = dict(s)
            u = User.objects.filter(id=d['user_id']).first()
            d.pop('user_id')
            Shift.objects.create(user=u, **d)
    except: pass

    # 10. Coupons
    try:
        coupons = cursor.execute("SELECT * FROM coupons").fetchall()
        for c in coupons:
            Coupon.objects.create(**dict(c))
    except: pass

    # 11. User Addresses
    try:
        addresses = cursor.execute("SELECT * FROM user_addresses").fetchall()
        for a in addresses:
            d = dict(a)
            u = User.objects.filter(id=d['user_id']).first()
            d.pop('user_id')
            if u: UserAddress.objects.create(user=u, **d)
    except: pass

    # 12. Settings
    try:
        for s in cursor.execute("SELECT * FROM settings").fetchall():
            Setting.objects.create(**dict(s))
    except: pass

    # 13. Knowledge Base
    try:
        for k in cursor.execute("SELECT * FROM knowledge_base").fetchall():
            KnowledgeBase.objects.create(**dict(k))
    except: pass

    # 14. Flash Sales
    try:
        for f in cursor.execute("SELECT * FROM flash_sales").fetchall():
            FlashSale.objects.create(**dict(f))
    except: pass

    # 15. Delivery Zones
    try:
        for dz in cursor.execute("SELECT * FROM delivery_zones").fetchall():
            DeliveryZone.objects.create(**dict(dz))
    except: pass

    # 16. Batches
    try:
        for b in cursor.execute("SELECT * FROM batches").fetchall():
            d = dict(b)
            p = Product.objects.filter(id=d['product_id']).first()
            d.pop('product_id')
            if p: Batch.objects.create(product=p, **d)
    except: pass

    # 17. Raw Materials
    try:
        for rm in cursor.execute("SELECT * FROM raw_materials").fetchall():
            RawMaterial.objects.create(**dict(rm))
    except: pass

    # 18. Translation Audits
    try:
        for ta in cursor.execute("SELECT * FROM translation_audit").fetchall():
            TranslationAudit.objects.create(**dict(ta))
    except: pass

    # 19. Integrations
    try:
        for i in cursor.execute("SELECT * FROM integrations").fetchall():
            Integration.objects.create(**dict(i))
    except: pass

    # 20. Audit Logs
    try:
        logs = cursor.execute("SELECT * FROM audit_logs").fetchall()
        for log in logs:
            d = dict(log)
            d.pop('id', None)
            AuditLog.objects.create(**d)
    except: pass

    conn.close()
    print("Migration complete!")

if __name__ == "__main__":
    migrate()

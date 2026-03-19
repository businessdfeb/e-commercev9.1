from django.db import models
from django.contrib.auth.models import AbstractUser
import datetime
import uuid


def generate_prefixed_id(prefix):
    return f"{prefix}{uuid.uuid4().hex[:8].upper()}"

class User(AbstractUser):
    ROLE_CUSTOMER = 'customer'
    ROLE_STAFF = 'staff'
    ROLE_ADMIN = 'admin'
    ROLE_CHOICES = [
        (ROLE_CUSTOMER, 'Customer'),
        (ROLE_STAFF, 'Staff'),
        (ROLE_ADMIN, 'Admin'),
    ]

    id = models.CharField(max_length=100, primary_key=True)
    role = models.CharField(
        max_length=50,
        choices=ROLE_CHOICES,
        default=ROLE_CUSTOMER,
    )
    phone = models.CharField(max_length=50, null=True, blank=True)
    points = models.IntegerField(default=0)
    wishlist = models.TextField(default='[]', blank=True)
    
    # We allow the old `name` field
    name = models.CharField(max_length=100, null=True, blank=True)

    def save(self, *args, **kwargs):
        # When updating an existing user, Django may call save(update_fields=[...]).
        # In that case, we must not change the primary key on the in-memory instance,
        # since the update query will still filter by the old pk.
        if self._state.adding and not self.id:
            self.id = generate_prefixed_id('USR-')

        if self.is_superuser and not self.role:
            self.role = self.ROLE_ADMIN
        if self.role in {self.ROLE_STAFF, self.ROLE_ADMIN}:
            self.is_staff = True
        elif not self.is_superuser:
            self.is_staff = False
        super().save(*args, **kwargs)

class Product(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    name = models.CharField(max_length=255, null=True, blank=True)
    price = models.FloatField(null=True, blank=True)
    cost_price = models.FloatField(default=0)
    category = models.CharField(max_length=255, null=True, blank=True)
    category_id = models.CharField(max_length=100, null=True, blank=True)
    brand = models.CharField(max_length=255, null=True, blank=True)
    image = models.TextField(null=True, blank=True)
    stock = models.IntegerField(null=True, blank=True)
    colors = models.TextField(null=True, blank=True) # JSON strings
    sizes = models.TextField(null=True, blank=True) # JSON strings
    rating = models.FloatField(null=True, blank=True)
    reviewsCount = models.IntegerField(null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    sku = models.CharField(max_length=100, null=True, blank=True, db_index=True)
    barcode = models.CharField(max_length=100, null=True, blank=True, db_index=True)
    featured = models.IntegerField(default=0)
    slug = models.CharField(max_length=255, null=True, blank=True, db_index=True)
    requires_serial = models.BooleanField(default=False)

    def save(self, *args, **kwargs):
        if not self.id:
            self.id = generate_prefixed_id('PROD-')
        super().save(*args, **kwargs)

    class Meta:
        ordering = ['name', 'id']

class Category(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    name = models.CharField(max_length=255, null=True, blank=True)
    slug = models.CharField(max_length=255, null=True, blank=True, db_index=True)
    parent_id = models.CharField(max_length=100, null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    image = models.TextField(null=True, blank=True)

    def save(self, *args, **kwargs):
        if not self.id:
            self.id = generate_prefixed_id('CAT-')
        super().save(*args, **kwargs)

    class Meta:
        ordering = ['name', 'id']

class ProductVariant(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='variants')
    name = models.CharField(max_length=255, null=True, blank=True)
    value = models.CharField(max_length=255, null=True, blank=True)
    price_modifier = models.FloatField(default=0)
    stock = models.IntegerField(default=0)
    sku = models.CharField(max_length=100, null=True, blank=True)

    def save(self, *args, **kwargs):
        if not self.id:
            self.id = generate_prefixed_id('VAR-')
        super().save(*args, **kwargs)

class ProductImage(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='images')
    url = models.TextField(null=True, blank=True)
    alt_text = models.CharField(max_length=255, null=True, blank=True)
    is_primary = models.IntegerField(default=0)

    def save(self, *args, **kwargs):
        if not self.id:
            self.id = generate_prefixed_id('IMG-')
        super().save(*args, **kwargs)

class StaffDetail(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, primary_key=True)
    salary = models.FloatField(default=0)
    join_date = models.CharField(max_length=100, null=True, blank=True)
    status = models.CharField(max_length=50, default='Active')
    position = models.CharField(max_length=255, null=True, blank=True)
    department = models.CharField(max_length=255, null=True, blank=True)

class Shift(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    register_label = models.CharField(max_length=100, null=True, blank=True)
    start_time = models.DateTimeField(auto_now_add=True, null=True, blank=True)
    end_time = models.DateTimeField(null=True, blank=True)
    starting_cash = models.FloatField(default=0)
    ending_cash = models.FloatField(default=0)
    actual_cash = models.FloatField(default=0)
    status = models.CharField(max_length=50, default='Open')
    notes = models.TextField(null=True, blank=True)

    def save(self, *args, **kwargs):
        if not self.id:
            self.id = generate_prefixed_id('SH-')
        super().save(*args, **kwargs)

class Order(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    customer = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='orders')
    customer_name = models.CharField(max_length=255, null=True, blank=True) # Fallback if user deleted
    date = models.DateTimeField(auto_now_add=True, db_index=True, null=True, blank=True)
    total = models.FloatField(null=True, blank=True)
    status = models.CharField(max_length=50, null=True, blank=True, db_index=True)
    trackingNumber = models.CharField(max_length=100, null=True, blank=True, db_index=True)
    deliveryMethod = models.CharField(max_length=100, null=True, blank=True)
    phone = models.CharField(max_length=50, null=True, blank=True)
    email = models.CharField(max_length=255, null=True, blank=True, db_index=True)
    note = models.TextField(null=True, blank=True)
    shippingAddress = models.TextField(null=True, blank=True)
    paymentMethod = models.CharField(max_length=100, null=True, blank=True)
    discount = models.FloatField(default=0)
    cash_tendered = models.FloatField(null=True, blank=True)
    change_due = models.FloatField(null=True, blank=True)
    couponCode = models.CharField(max_length=100, null=True, blank=True)
    points_redeemed = models.IntegerField(default=0)
    shift = models.ForeignKey('Shift', on_delete=models.SET_NULL, null=True, blank=True, related_name='orders')
    tracking_access_token = models.CharField(max_length=64, unique=True, db_index=True, null=True, blank=True)

    def save(self, *args, **kwargs):
        # Ensure we never store a date-only string in a DateTimeField.
        # sqlite's django_datetime_trunc implementation expects a full datetime.
        if isinstance(self.date, str):
            # Parse date or datetime string; fall back to string as-is if parsing fails.
            from django.utils.dateparse import parse_datetime, parse_date

            dt = parse_datetime(self.date)
            if dt is None:
                d = parse_date(self.date)
                if d is not None:
                    dt = datetime.datetime.combine(d, datetime.time.min)
            if dt is not None:
                self.date = dt
        elif isinstance(self.date, datetime.date) and not isinstance(self.date, datetime.datetime):
            self.date = datetime.datetime.combine(self.date, datetime.time.min)

        if not self.id:
            self.id = generate_prefixed_id('ORD-')
        if not self.tracking_access_token:
            self.tracking_access_token = uuid.uuid4().hex
        super().save(*args, **kwargs)

    class Meta:
        ordering = ['-date', '-id']

class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True)
    name = models.CharField(max_length=255, null=True, blank=True) # Snapshot
    price = models.FloatField(null=True, blank=True)
    cost_price = models.FloatField(default=0)
    quantity = models.IntegerField(null=True, blank=True)
    selectedColor = models.CharField(max_length=50, null=True, blank=True)
    selectedSize = models.CharField(max_length=50, null=True, blank=True)
    variant = models.ForeignKey(ProductVariant, on_delete=models.SET_NULL, null=True, blank=True)

class SerialNumber(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    number = models.CharField(max_length=100, unique=True, db_index=True)
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='serial_numbers')
    variant = models.ForeignKey(ProductVariant, on_delete=models.SET_NULL, null=True, blank=True, related_name='serial_numbers')
    status = models.CharField(max_length=50, default='Available') # Available, Sold, Returned, Damaged
    order_item = models.ForeignKey(OrderItem, on_delete=models.SET_NULL, null=True, blank=True, related_name='assigned_serials')
    last_updated = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        if not self.id:
            self.id = generate_prefixed_id('SN-')
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.product.name} - {self.number}"

class Coupon(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    code = models.CharField(max_length=100, unique=True, null=True, blank=True, db_index=True)
    type = models.CharField(max_length=50, null=True, blank=True)
    value = models.FloatField(null=True, blank=True)
    min_spend = models.FloatField(default=0)
    expiry_date = models.DateTimeField(null=True, blank=True)
    usage_count = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)

    def save(self, *args, **kwargs):
        if not self.id:
            self.id = generate_prefixed_id('CPN-')
        super().save(*args, **kwargs)

class UserAddress(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='addresses')
    address = models.TextField(null=True, blank=True)
    city = models.CharField(max_length=100, null=True, blank=True)
    district = models.CharField(max_length=100, null=True, blank=True)
    is_default = models.BooleanField(default=False)
    is_default_shipping = models.BooleanField(default=False)
    is_default_billing = models.BooleanField(default=False)

    def save(self, *args, **kwargs):
        if not self.id:
            self.id = generate_prefixed_id('ADDR-')
        super().save(*args, **kwargs)

class Setting(models.Model):
    key = models.CharField(max_length=100, primary_key=True)
    value = models.TextField(null=True, blank=True)

    class Meta:
        ordering = ['key']

class KnowledgeBase(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    question = models.TextField(null=True, blank=True)
    answer = models.TextField(null=True, blank=True)
    keywords = models.TextField(null=True, blank=True)

    def save(self, *args, **kwargs):
        if not self.id:
            self.id = generate_prefixed_id('KB-')
        super().save(*args, **kwargs)

    class Meta:
        ordering = ['question', 'id']

class FlashSale(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='flash_sales', null=True, blank=True)
    discount_price = models.FloatField(null=True, blank=True)
    start_time = models.DateTimeField(null=True, blank=True)
    end_time = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

    def save(self, *args, **kwargs):
        if not self.id:
            self.id = generate_prefixed_id('FS-')
        super().save(*args, **kwargs)

    class Meta:
        ordering = ['-start_time', 'id']

class DeliveryZone(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    name = models.CharField(max_length=255, null=True, blank=True)
    region = models.CharField(max_length=255, null=True, blank=True)
    base_fee = models.FloatField(null=True, blank=True)
    min_order = models.FloatField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

    def save(self, *args, **kwargs):
        if not self.id:
            self.id = generate_prefixed_id('DZN-')
        super().save(*args, **kwargs)

    class Meta:
        ordering = ['name', 'id']

class Batch(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True)
    batch_number = models.CharField(max_length=100, null=True, blank=True)
    expiry_date = models.DateField(null=True, blank=True)
    quantity = models.IntegerField(null=True, blank=True)
    status = models.CharField(max_length=50, null=True, blank=True)

    def save(self, *args, **kwargs):
        if not self.id:
            self.id = generate_prefixed_id('BAT-')
        super().save(*args, **kwargs)

    class Meta:
        ordering = ['expiry_date', 'id']

class RawMaterial(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    name = models.CharField(max_length=255, null=True, blank=True)
    stock = models.IntegerField(null=True, blank=True)
    unit = models.CharField(max_length=50, null=True, blank=True)
    min_stock = models.IntegerField(null=True, blank=True)

    def save(self, *args, **kwargs):
        if not self.id:
            self.id = generate_prefixed_id('RM-')
        super().save(*args, **kwargs)

    class Meta:
        ordering = ['name', 'id']

class TranslationAudit(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    key = models.CharField(max_length=255, null=True, blank=True)
    lao = models.TextField(null=True, blank=True)
    thai = models.TextField(null=True, blank=True)
    english = models.TextField(null=True, blank=True)
    status = models.CharField(max_length=50, null=True, blank=True)
    last_updated = models.DateTimeField(auto_now=True, null=True, blank=True)

class Integration(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    name = models.CharField(max_length=255, null=True, blank=True)
    provider = models.CharField(max_length=255, null=True, blank=True)
    type = models.CharField(max_length=100, null=True, blank=True)
    status = models.CharField(max_length=50, null=True, blank=True)
    config = models.TextField(null=True, blank=True)

class AuditLog(models.Model):
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    action = models.CharField(max_length=255, null=True, blank=True)
    details = models.TextField(null=True, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True, null=True, blank=True)
    ip_address = models.CharField(max_length=50, null=True, blank=True)

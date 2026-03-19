import json
from rest_framework import serializers
from .models import (
    Product, ProductVariant, ProductImage, Order, OrderItem, User,
    Category, FlashSale, Setting, KnowledgeBase,
    Batch, RawMaterial, Shift, StaffDetail, Coupon, SerialNumber, DeliveryZone,
    UserAddress,
    AuditLog
)

class UserAddressSerializer(serializers.ModelSerializer):
    firstName = serializers.SerializerMethodField()
    lastName = serializers.SerializerMethodField()
    state = serializers.SerializerMethodField()
    zipCode = serializers.SerializerMethodField()
    country = serializers.SerializerMethodField()
    isDefaultShipping = serializers.SerializerMethodField()
    isDefaultBilling = serializers.SerializerMethodField()

    class Meta:
        model = UserAddress
        fields = [
            'id',
            'firstName',
            'lastName',
            'address',
            'city',
            'state',
            'zipCode',
            'country',
            'isDefaultShipping',
            'isDefaultBilling',
        ]

    def get_firstName(self, obj):
        return ''

    def get_lastName(self, obj):
        return ''

    def get_state(self, obj):
        return obj.district or ''

    def get_zipCode(self, obj):
        return ''

    def get_country(self, obj):
        return ''

    def get_isDefaultShipping(self, obj):
        return bool(obj.is_default_shipping)

    def get_isDefaultBilling(self, obj):
        return bool(obj.is_default_billing)

class UserSerializer(serializers.ModelSerializer):
    addresses = UserAddressSerializer(many=True, read_only=True)
    wishlist = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'email', 'name', 'role', 'phone', 'points', 'addresses', 'wishlist']

    def get_wishlist(self, obj):
        try:
            value = json.loads(obj.wishlist or '[]')
        except (TypeError, json.JSONDecodeError):
            return []

        return value if isinstance(value, list) else []

class BatchSerializer(serializers.ModelSerializer):
    class Meta:
        model = Batch
        fields = '__all__'
        extra_kwargs = {
            'id': {'required': False},
        }

class RawMaterialSerializer(serializers.ModelSerializer):
    class Meta:
        model = RawMaterial
        fields = '__all__'
        extra_kwargs = {
            'id': {'required': False},
        }

class ShiftSerializer(serializers.ModelSerializer):
    userName = serializers.SerializerMethodField()
    orderCount = serializers.SerializerMethodField()
    salesTotal = serializers.SerializerMethodField()
    expectedCash = serializers.SerializerMethodField()
    cashVariance = serializers.SerializerMethodField()

    class Meta:
        model = Shift
        fields = '__all__'

    def get_userName(self, obj):
        if not obj.user:
            return 'Unassigned'
        return obj.user.name or obj.user.username or obj.user.email or obj.user.id

    def get_orderCount(self, obj):
        return obj.orders.count()

    def get_salesTotal(self, obj):
        return round(sum(float(order.total or 0) for order in obj.orders.all()), 2)

    def get_expectedCash(self, obj):
        return round(float(obj.ending_cash or obj.starting_cash or 0), 2)

    def get_cashVariance(self, obj):
        if obj.actual_cash is None:
            return 0
        return round(float(obj.actual_cash or 0) - float(obj.ending_cash or obj.starting_cash or 0), 2)

class StaffDetailSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    class Meta:
        model = StaffDetail
        fields = '__all__'


class CouponSerializer(serializers.ModelSerializer):
    class Meta:
        model = Coupon
        fields = '__all__'
        extra_kwargs = {
            'id': {'required': False},
        }


class DeliveryZoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = DeliveryZone
        fields = '__all__'
        extra_kwargs = {
            'id': {'required': False},
        }


class AuditLogSerializer(serializers.ModelSerializer):
    userName = serializers.SerializerMethodField()

    class Meta:
        model = AuditLog
        fields = ['id', 'action', 'details', 'timestamp', 'ip_address', 'user', 'userName']

    def get_userName(self, obj):
        if not obj.user:
            return 'System'
        return obj.user.name or obj.user.username or obj.user.email or obj.user.id

class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = '__all__'

class FlashSaleSerializer(serializers.ModelSerializer):
    class Meta:
        model = FlashSale
        fields = '__all__'
        extra_kwargs = {
            'id': {'required': False},
        }

class SettingSerializer(serializers.ModelSerializer):
    BOOLEAN_SETTING_KEYS = {
        'enableGuestCheckout',
        'requirePhoneVerification',
        'enableStripe',
        'enablePayPal',
        'enableCOD',
        'orderConfirmationEmail',
        'shippingUpdatesEmail',
        'smsNotifications',
        'require2FAForAdmins',
    }
    NUMBER_SETTING_KEYS = {
        'taxRate',
        'pointsPerCurrency',
        'flatRateShipping',
        'freeShippingThreshold',
        'sessionTimeout',
        'stockAlertThreshold',
    }
    STRING_ARRAY_SETTING_KEYS = {
        'opoKeywords',
    }
    ENUM_SETTING_VALUES = {
        'theme': {'light', 'dark'},
    }

    class Meta:
        model = Setting
        fields = '__all__'

    def validate(self, attrs):
        attrs = super().validate(attrs)
        key = attrs.get('key') or getattr(self.instance, 'key', None)
        raw_value = attrs.get('value', getattr(self.instance, 'value', None))

        if not key or raw_value is None:
            return attrs

        if key == 'marketing_slides':
            self._validate_marketing_slides(raw_value)
        elif key == 'marketing_news':
            self._validate_marketing_news(raw_value)
        else:
            self._validate_core_setting(key, raw_value)

        return attrs

    def _parse_json_value(self, raw_value):
        try:
            return json.loads(raw_value)
        except (TypeError, json.JSONDecodeError):
            raise serializers.ValidationError({'value': 'Setting value must be valid JSON.'})

    def _normalize_numeric_id(self, value, item_name):
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            return int(value)
        if isinstance(value, str) and value.strip() and value.strip().isdigit():
            return int(value.strip())
        raise serializers.ValidationError({'value': f'{item_name} must include a numeric id.'})

    def _require_non_empty_string(self, value, item_name, field_name):
        if not isinstance(value, str) or not value.strip():
            raise serializers.ValidationError({'value': f'{item_name} must include {field_name}.'})
        return value.strip()

    def _validate_marketing_slides(self, raw_value):
        parsed_value = self._parse_json_value(raw_value)
        if not isinstance(parsed_value, list):
            raise serializers.ValidationError({'value': 'Slides must be a JSON array.'})

        seen_ids = set()
        for index, item in enumerate(parsed_value, start=1):
            if not isinstance(item, dict):
                raise serializers.ValidationError({'value': f'Slide {index} must be an object.'})

            slide_id = self._normalize_numeric_id(item.get('id'), f'Slide {index}')
            if slide_id in seen_ids:
                raise serializers.ValidationError({'value': f'Slide ids must be unique. Duplicate id: {slide_id}.'})
            seen_ids.add(slide_id)

            self._require_non_empty_string(item.get('title'), f'Slide {index}', 'a title')
            self._require_non_empty_string(item.get('subtitle'), f'Slide {index}', 'a subtitle')
            self._require_non_empty_string(item.get('image'), f'Slide {index}', 'an image URL')
            self._require_non_empty_string(item.get('cta'), f'Slide {index}', 'CTA text')
            self._require_non_empty_string(item.get('color'), f'Slide {index}', 'a theme color')

            description = item.get('description')
            if description is not None and not isinstance(description, str):
                raise serializers.ValidationError({'value': f'Slide {index} description must be a string.'})

    def _validate_marketing_news(self, raw_value):
        parsed_value = self._parse_json_value(raw_value)
        if not isinstance(parsed_value, list):
            raise serializers.ValidationError({'value': 'News must be a JSON array.'})

        seen_ids = set()
        for index, item in enumerate(parsed_value, start=1):
            if not isinstance(item, dict):
                raise serializers.ValidationError({'value': f'News item {index} must be an object.'})

            news_id = self._normalize_numeric_id(item.get('id'), f'News item {index}')
            if news_id in seen_ids:
                raise serializers.ValidationError({'value': f'News ids must be unique. Duplicate id: {news_id}.'})
            seen_ids.add(news_id)

            self._require_non_empty_string(item.get('content'), f'News item {index}', 'content')
            if not isinstance(item.get('active'), bool):
                raise serializers.ValidationError({'value': f'News item {index} must include a boolean active flag.'})

    def _validate_core_setting(self, key, raw_value):
        managed_keys = (
            self.BOOLEAN_SETTING_KEYS
            | self.NUMBER_SETTING_KEYS
            | self.STRING_ARRAY_SETTING_KEYS
            | set(self.ENUM_SETTING_VALUES.keys())
        )
        if key not in managed_keys:
            return

        parsed_value = self._parse_json_value(raw_value)

        if key in self.BOOLEAN_SETTING_KEYS and not isinstance(parsed_value, bool):
            raise serializers.ValidationError({'value': f'{key} must be a boolean.'})

        if key in self.NUMBER_SETTING_KEYS:
            if not isinstance(parsed_value, (int, float)) or isinstance(parsed_value, bool):
                raise serializers.ValidationError({'value': f'{key} must be a number.'})

        if key in self.STRING_ARRAY_SETTING_KEYS:
            if not isinstance(parsed_value, list) or any(not isinstance(item, str) for item in parsed_value):
                raise serializers.ValidationError({'value': f'{key} must be an array of strings.'})

        if key in self.ENUM_SETTING_VALUES and parsed_value not in self.ENUM_SETTING_VALUES[key]:
            raise serializers.ValidationError({'value': f'{key} has an invalid value.'})

class KnowledgeBaseSerializer(serializers.ModelSerializer):
    class Meta:
        model = KnowledgeBase
        fields = '__all__'


class ProductVariantSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductVariant
        fields = '__all__'

class SerialNumberSerializer(serializers.ModelSerializer):
    class Meta:
        model = SerialNumber
        fields = '__all__'

class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = '__all__'

class ProductSerializer(serializers.ModelSerializer):
    variants = ProductVariantSerializer(many=True, read_only=True)
    images = ProductImageSerializer(many=True, read_only=True)
    colors = serializers.SerializerMethodField()
    sizes = serializers.SerializerMethodField()
    featured = serializers.SerializerMethodField()
    flashSalePrice = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = '__all__'

    def get_colors(self, obj):
        try:
            return json.loads(obj.colors) if obj.colors else []
        except (json.JSONDecodeError, TypeError, ValueError):
            return []

    def get_sizes(self, obj):
        try:
            return json.loads(obj.sizes) if obj.sizes else []
        except (json.JSONDecodeError, TypeError, ValueError):
            return []

    def get_featured(self, obj):
        return obj.featured == 1
        
    def get_flashSalePrice(self, obj):
        # We check if it's already annotated to avoid extra queries
        if hasattr(obj, 'annotated_flash_price'):
            return obj.annotated_flash_price
        
        from .models import FlashSale
        fs = FlashSale.objects.filter(product=obj, is_active=True).first()
        return fs.discount_price if fs else None

class OrderItemSerializer(serializers.ModelSerializer):
    productId = serializers.SerializerMethodField()
    variantId = serializers.SerializerMethodField()
    image = serializers.SerializerMethodField()
    category = serializers.SerializerMethodField()
    variantLabel = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            'id',
            'product',
            'productId',
            'name',
            'image',
            'category',
            'price',
            'cost_price',
            'quantity',
            'selectedColor',
            'selectedSize',
            'variant',
            'variantId',
            'variantLabel',
        ]

    def get_productId(self, obj):
        return obj.product_id

    def get_variantId(self, obj):
        return obj.variant_id

    def get_image(self, obj):
        if obj.product and obj.product.image:
            return obj.product.image
        return ''

    def get_category(self, obj):
        if obj.product and obj.product.category:
            return obj.product.category
        return ''

    def get_variantLabel(self, obj):
        if obj.variant and obj.variant.name and obj.variant.value:
            return f'{obj.variant.name}: {obj.variant.value}'
        if obj.selectedColor and obj.selectedSize:
            return f'Color: {obj.selectedColor}, Size: {obj.selectedSize}'
        if obj.selectedColor:
            return f'Color: {obj.selectedColor}'
        if obj.selectedSize:
            return f'Size: {obj.selectedSize}'
        return ''

class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    
    class Meta:
        model = Order
        fields = '__all__'

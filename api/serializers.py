import json
from rest_framework import serializers
from .models import (
    Product, ProductVariant, ProductImage, Order, OrderItem, User,
    Category, FlashSale, Setting, KnowledgeBase,
    Batch, RawMaterial, Shift, StaffDetail, Coupon, SerialNumber
)

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'email', 'name', 'role', 'phone']

class BatchSerializer(serializers.ModelSerializer):
    class Meta:
        model = Batch
        fields = '__all__'

class RawMaterialSerializer(serializers.ModelSerializer):
    class Meta:
        model = RawMaterial
        fields = '__all__'

class ShiftSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shift
        fields = '__all__'

class StaffDetailSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    class Meta:
        model = StaffDetail
        fields = '__all__'


class CouponSerializer(serializers.ModelSerializer):
    class Meta:
        model = Coupon
        fields = '__all__'

class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = '__all__'

class FlashSaleSerializer(serializers.ModelSerializer):
    class Meta:
        model = FlashSale
        fields = '__all__'

class SettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = Setting
        fields = '__all__'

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
    class Meta:
        model = OrderItem
        fields = '__all__'

class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    
    class Meta:
        model = Order
        fields = '__all__'

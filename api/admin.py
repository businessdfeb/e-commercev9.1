from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import (
    Batch,
    Category,
    Coupon,
    FlashSale,
    KnowledgeBase,
    Order,
    OrderItem,
    Product,
    ProductImage,
    ProductVariant,
    RawMaterial,
    SerialNumber,
    Setting,
    Shift,
    StaffDetail,
    User,
    UserAddress,
)

admin.site.site_header = 'ProStore Administration'
admin.site.site_title = 'ProStore Admin'
admin.site.index_title = 'Welcome to ProStore Administration'


class UserAddressInline(admin.TabularInline):
    model = UserAddress
    extra = 0
    exclude = ('id',)
    fields = ('id', 'address', 'city', 'district', 'is_default', 'is_default_shipping', 'is_default_billing')


class ProductVariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 0
    exclude = ('id',)
    fields = ('id', 'name', 'value', 'price_modifier', 'stock', 'sku')


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 0
    exclude = ('id',)
    fields = ('id', 'url', 'alt_text', 'is_primary')


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    fields = ('product', 'name', 'price', 'quantity', 'selectedColor', 'selectedSize', 'variant')
    readonly_fields = ('product', 'name', 'price', 'quantity', 'selectedColor', 'selectedSize', 'variant')
    can_delete = False


@admin.register(ProductVariant)
class ProductVariantAdmin(admin.ModelAdmin):
    list_display = ('id', 'product', 'name', 'value', 'price_modifier', 'stock', 'sku')
    search_fields = ('id', 'product__name', 'name', 'value', 'sku')
    autocomplete_fields = ('product',)
    exclude = ('id',)
    list_select_related = ('product',)


@admin.register(OrderItem)
class OrderItemAdmin(admin.ModelAdmin):
    list_display = ('id', 'order', 'product', 'name', 'quantity', 'price', 'variant')
    search_fields = ('order__id', 'product__name', 'name', 'variant__sku')
    autocomplete_fields = ('order', 'product', 'variant')
    list_select_related = ('order', 'product', 'variant')


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ('email', 'name', 'role', 'phone', 'is_staff', 'is_active')
    search_fields = ('email', 'name', 'phone', 'username')
    ordering = ('email',)
    inlines = [UserAddressInline]
    list_filter = ('role', 'is_staff', 'is_superuser', 'is_active')

    fieldsets = BaseUserAdmin.fieldsets + (
        ('ProStore Fields', {'fields': ('name', 'role', 'phone', 'points')}),
    )
    add_fieldsets = BaseUserAdmin.add_fieldsets + (
        ('ProStore Fields', {'fields': ('name', 'email', 'role', 'phone', 'points')}),
    )


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'category', 'price', 'stock', 'featured', 'variant_count', 'image_count')
    search_fields = ('id', 'name', 'category', 'brand', 'sku', 'barcode')
    list_filter = ('category', 'featured', 'requires_serial')
    inlines = [ProductVariantInline, ProductImageInline]
    exclude = ('id',)
    ordering = ('name',)

    @admin.display(description='Variants')
    def variant_count(self, obj):
        return obj.variants.count()

    @admin.display(description='Images')
    def image_count(self, obj):
        return obj.images.count()


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ('id', 'customer_name', 'status', 'total', 'paymentMethod', 'item_count', 'date')
    search_fields = ('id', 'customer_name', 'email', 'phone', 'trackingNumber')
    list_filter = ('status', 'paymentMethod', 'deliveryMethod', 'date')
    readonly_fields = ('date',)
    inlines = [OrderItemInline]
    exclude = ('id',)
    autocomplete_fields = ('customer', 'shift')
    date_hierarchy = 'date'
    ordering = ('-date',)
    list_select_related = ('customer', 'shift')

    @admin.display(description='Items')
    def item_count(self, obj):
        return obj.items.count()


@admin.register(KnowledgeBase)
class KnowledgeBaseAdmin(admin.ModelAdmin):
    list_display = ('id', 'short_question')
    search_fields = ('id', 'question', 'answer', 'keywords')
    exclude = ('id',)

    @admin.display(description='Question')
    def short_question(self, obj):
        return (obj.question or '')[:80]


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'slug', 'parent_id')
    search_fields = ('id', 'name', 'slug', 'parent_id')
    exclude = ('id',)


@admin.register(FlashSale)
class FlashSaleAdmin(admin.ModelAdmin):
    list_display = ('id', 'product', 'discount_price', 'start_time', 'end_time', 'is_active')
    search_fields = ('id', 'product__name')
    list_filter = ('is_active', 'start_time', 'end_time')
    exclude = ('id',)
    actions = ('mark_active', 'mark_inactive')
    autocomplete_fields = ('product',)
    ordering = ('-start_time',)

    @admin.action(description='Mark selected flash sales as active')
    def mark_active(self, request, queryset):
        queryset.update(is_active=True)

    @admin.action(description='Mark selected flash sales as inactive')
    def mark_inactive(self, request, queryset):
        queryset.update(is_active=False)


@admin.register(Coupon)
class CouponAdmin(admin.ModelAdmin):
    list_display = ('code', 'type', 'value', 'min_spend', 'expiry_date', 'usage_count', 'is_active')
    search_fields = ('code', 'type')
    list_filter = ('type', 'is_active', 'expiry_date')
    exclude = ('id',)
    actions = ('mark_active', 'mark_inactive')
    ordering = ('-expiry_date', 'code')

    @admin.action(description='Mark selected coupons as active')
    def mark_active(self, request, queryset):
        queryset.update(is_active=True)

    @admin.action(description='Mark selected coupons as inactive')
    def mark_inactive(self, request, queryset):
        queryset.update(is_active=False)


@admin.register(Setting)
class SettingAdmin(admin.ModelAdmin):
    list_display = ('key', 'short_value')
    search_fields = ('key', 'value')

    @admin.display(description='Value')
    def short_value(self, obj):
        value = obj.value or ''
        return value[:80]


@admin.register(Batch)
class BatchAdmin(admin.ModelAdmin):
    list_display = ('id', 'product', 'batch_number', 'expiry_date', 'quantity', 'status')
    search_fields = ('id', 'batch_number', 'product__name')
    list_filter = ('status', 'expiry_date')
    exclude = ('id',)
    autocomplete_fields = ('product',)
    ordering = ('expiry_date',)
    list_select_related = ('product',)


@admin.register(RawMaterial)
class RawMaterialAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'stock', 'unit', 'min_stock')
    search_fields = ('id', 'name', 'unit')
    exclude = ('id',)


@admin.register(Shift)
class ShiftAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'start_time', 'end_time', 'status', 'starting_cash', 'ending_cash')
    search_fields = ('id', 'user__email', 'user__name')
    list_filter = ('status', 'start_time', 'end_time')
    exclude = ('id',)
    readonly_fields = ('start_time', 'end_time')
    actions = ('mark_open', 'mark_closed')
    autocomplete_fields = ('user',)
    date_hierarchy = 'start_time'
    ordering = ('-start_time',)
    list_select_related = ('user',)

    @admin.action(description='Mark selected shifts as open')
    def mark_open(self, request, queryset):
        queryset.update(status='Open')

    @admin.action(description='Mark selected shifts as closed')
    def mark_closed(self, request, queryset):
        queryset.update(status='Closed')


@admin.register(StaffDetail)
class StaffDetailAdmin(admin.ModelAdmin):
    list_display = ('user', 'position', 'department', 'salary', 'status', 'join_date')
    search_fields = ('user__email', 'user__name', 'position', 'department')
    list_filter = ('status', 'department', 'join_date')
    autocomplete_fields = ('user',)
    list_select_related = ('user',)


@admin.register(SerialNumber)
class SerialNumberAdmin(admin.ModelAdmin):
    list_display = ('number', 'product', 'variant', 'status', 'order_item', 'last_updated')
    search_fields = ('number', 'product__name', 'variant__sku', 'variant__value')
    list_filter = ('status', 'last_updated', 'product')
    exclude = ('id',)
    readonly_fields = ('last_updated',)
    actions = ('mark_available', 'mark_sold', 'mark_damaged')
    autocomplete_fields = ('product', 'variant', 'order_item')
    ordering = ('-last_updated',)
    list_select_related = ('product', 'variant', 'order_item')

    @admin.action(description='Mark selected serial numbers as available')
    def mark_available(self, request, queryset):
        queryset.update(status='Available')

    @admin.action(description='Mark selected serial numbers as sold')
    def mark_sold(self, request, queryset):
        queryset.update(status='Sold')

    @admin.action(description='Mark selected serial numbers as damaged')
    def mark_damaged(self, request, queryset):
        queryset.update(status='Damaged')

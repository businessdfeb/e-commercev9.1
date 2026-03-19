from django.urls import path, include, re_path
from rest_framework.routers import DefaultRouter
from .views import (
    ProductViewSet, OrderViewSet, login_view, register_view,
    CategoryViewSet, FlashSaleViewSet, SettingViewSet, KnowledgeBaseViewSet,
    validate_coupon, create_payment_intent, current_user_view,
    BatchViewSet, RawMaterialViewSet, ShiftViewSet, StaffDetailViewSet,
    SerialNumberViewSet, CouponViewSet, DeliveryZoneViewSet, AuditLogViewSet,
    current_shift, open_shift, close_shift, order_quote, manager_analytics, customers_view,
    offline_conflict_history, offline_conflict_analytics
)

router = DefaultRouter(trailing_slash=False) # Prefer slashless URLs from the frontend
router.trailing_slash = '/?'  # Accept both /api/products and /api/products/
router.register(r'products', ProductViewSet)
router.register(r'orders', OrderViewSet)
router.register(r'categories', CategoryViewSet)
router.register(r'flash-sales', FlashSaleViewSet)
router.register(r'coupons', CouponViewSet)
router.register(r'delivery-zones', DeliveryZoneViewSet)
router.register(r'settings', SettingViewSet)
router.register(r'knowledge-base', KnowledgeBaseViewSet)
router.register(r'inventory/batches', BatchViewSet)
router.register(r'inventory/raw-materials', RawMaterialViewSet)
router.register(r'shifts', ShiftViewSet)
router.register(r'staff', StaffDetailViewSet)
router.register(r'serials', SerialNumberViewSet)
router.register(r'audit-logs', AuditLogViewSet)

urlpatterns = [
    # Custom paths FIRST (before router) to prevent router from capturing these as <pk>
    path('audit-logs/export', AuditLogViewSet.as_view({'get': 'export'}), name='audit_logs_export'),
    path('offline-conflicts/history', offline_conflict_history, name='offline_conflict_history'),
    path('analytics/offline-conflicts', offline_conflict_analytics, name='offline_conflict_analytics'),
    path('shifts/current', current_shift, name='current_shift'),
    path('shifts/open', open_shift, name='open_shift'),
    path('shifts/close', close_shift, name='close_shift'),
    path('orders/quote', order_quote, name='order_quote'),
    path('login', login_view, name='login'),
    path('register', register_view, name='register'),
    path('coupons/validate', validate_coupon, name='validate_coupon'),
    path('create-payment-intent', create_payment_intent, name='create_payment_intent'),
    path('analytics/manager', manager_analytics, name='manager_analytics'),
    path('me', current_user_view, name='current_user'),
    re_path(r'^customers/?$', customers_view, name='customers'),
    # Router last
    path('', include(router.urls)),
]

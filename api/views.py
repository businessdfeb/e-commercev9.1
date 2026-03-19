from rest_framework import viewsets, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.permissions import BasePermission, SAFE_METHODS
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from django.db.models import Sum, Count, Max, Q
from .models import (
    Product, Order, User, Category, FlashSale, Setting, KnowledgeBase, Coupon,
    Batch, RawMaterial, Shift, StaffDetail, SerialNumber, DeliveryZone, AuditLog,
    UserAddress,
    ProductVariant, OrderItem,
)
from .serializers import (
    ProductSerializer, OrderSerializer, UserSerializer,
    CategorySerializer, FlashSaleSerializer, SettingSerializer, KnowledgeBaseSerializer,
    BatchSerializer, RawMaterialSerializer, ShiftSerializer, StaffDetailSerializer,
    CouponSerializer, DeliveryZoneSerializer, AuditLogSerializer,
    SerialNumberSerializer
)
import uuid
from django.utils import timezone
from django.http import HttpResponse
from datetime import datetime, timedelta
import csv
import json
import re


PRIVILEGED_ROLES = {User.ROLE_STAFF, User.ROLE_ADMIN}


def is_admin_user(user):
    return bool(
        user
        and user.is_authenticated
        and (user.is_superuser or user.role == User.ROLE_ADMIN)
    )


def require_admin_user(request):
    if not is_admin_user(request.user):
        raise PermissionDenied('Admin access required.')


def get_request_ip(request):
    forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if forwarded_for:
        return forwarded_for.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR')


def describe_setting_change(key, created=False):
    if key == 'marketing_slides':
        return 'Created marketing slideshow content.' if created else 'Updated marketing slideshow content.'
    if key == 'marketing_news':
        return 'Created marketing news ticker content.' if created else 'Updated marketing news ticker content.'
    return f'Created setting "{key}".' if created else f'Updated setting "{key}".'


def describe_coupon_change(coupon, action):
    code = coupon.code or coupon.id
    if action == 'created':
        return f'Created coupon "{code}".'
    if action == 'updated':
        return f'Updated coupon "{code}".'
    return f'Deleted coupon "{code}".'


def describe_delivery_zone_change(zone, action):
    name = zone.name or zone.region or zone.id
    if action == 'created':
        return f'Created delivery zone "{name}".'
    if action == 'updated':
        return f'Updated delivery zone "{name}".'
    return f'Deleted delivery zone "{name}".'


def describe_staff_change(user, action):
    label = user.name or user.email or user.username or user.id
    if user.email and user.email != label:
        label = f'{label} ({user.email})'
    if action == 'created':
        return f'Created staff account "{label}".'
    if action == 'updated':
        return f'Updated staff account "{label}".'
    return f'Deleted staff account "{label}".'


def describe_product_change(product, action):
    name = product.name or product.sku or product.id
    if action == 'created':
        return f'Created product "{name}".'
    if action == 'updated':
        return f'Updated product "{name}".'
    return f'Deleted product "{name}".'


def describe_category_change(category, action):
    name = category.name or category.slug or category.id
    if action == 'created':
        return f'Created category "{name}".'
    if action == 'updated':
        return f'Updated category "{name}".'
    return f'Deleted category "{name}".'


def describe_flash_sale_change(flash_sale, action):
    name = flash_sale.product.name if flash_sale.product and flash_sale.product.name else flash_sale.id
    if action == 'created':
        return f'Created flash sale for "{name}".'
    if action == 'updated':
        return f'Updated flash sale for "{name}".'
    return f'Deleted flash sale for "{name}".'


def describe_knowledge_base_change(entry, action):
    name = (entry.question or entry.id or '').strip()[:60] or entry.id
    if action == 'created':
        return f'Created knowledge base entry "{name}".'
    if action == 'updated':
        return f'Updated knowledge base entry "{name}".'
    return f'Deleted knowledge base entry "{name}".'


def describe_order_change(order, action):
    label = order.id
    if action == 'updated':
        return f'Updated order "{label}".'
    if action == 'deleted':
        return f'Deleted order "{label}".'
    return f'Updated order "{label}".'


def create_audit_log(request, action, details):
    user = request.user if getattr(request.user, 'is_authenticated', False) else None
    AuditLog.objects.create(
        user=user,
        action=action,
        details=details,
        ip_address=get_request_ip(request),
    )


def build_offline_conflict_log_details(action_type, order_id, register_label='', notes='', serial_numbers=None):
    action_label_map = {
        'retry': 'Retried',
        'cancel': 'Cancelled',
        'remap': 'Remapped serials for',
    }
    action_label = action_label_map.get(action_type, 'Updated')
    detail_parts = [f'{action_label} offline conflict order "{order_id}".']
    if register_label:
        detail_parts.append(f'Register: {register_label}.')
    if serial_numbers:
        detail_parts.append(f'Serials: {", ".join(serial_numbers)}.')
    if notes:
        detail_parts.append(f'Notes: {notes}.')
    return ' '.join(detail_parts)


def build_offline_conflict_history_queryset(request):
    order_id = (request.query_params.get('order_id') or '').strip()
    conflict_id = (request.query_params.get('conflict_id') or '').strip()
    action_type = (request.query_params.get('action_type') or '').strip().lower()
    actor = (request.query_params.get('actor') or '').strip()
    search = (request.query_params.get('search') or '').strip()
    date_from = (request.query_params.get('date_from') or '').strip()
    date_to = (request.query_params.get('date_to') or '').strip()

    queryset = AuditLog.objects.select_related('user').filter(
        action__startswith='pos.offline_conflicts.'
    ).order_by('-timestamp', '-id')

    if order_id:
        queryset = queryset.filter(details__icontains=f'"{order_id}"')
    if conflict_id:
        queryset = queryset.filter(details__icontains=conflict_id)
    if action_type in {'retry', 'cancel', 'remap'}:
        queryset = queryset.filter(action=f'pos.offline_conflicts.{action_type}')
    if actor:
        queryset = queryset.filter(
            Q(user__id__icontains=actor)
            | Q(user__name__icontains=actor)
            | Q(user__email__icontains=actor)
            | Q(user__username__icontains=actor)
        )
    if search:
        queryset = queryset.filter(
            Q(details__icontains=search)
            | Q(action__icontains=search)
        )
    if date_from:
        try:
            parsed_date_from = datetime.strptime(date_from, '%Y-%m-%d').date()
            start_of_day = timezone.make_aware(
                datetime.combine(parsed_date_from, datetime.min.time()),
                timezone.get_current_timezone(),
            )
            queryset = queryset.filter(timestamp__gte=start_of_day)
        except ValueError:
            pass
    if date_to:
        try:
            parsed_date_to = datetime.strptime(date_to, '%Y-%m-%d').date()
            end_of_day = timezone.make_aware(
                datetime.combine(parsed_date_to, datetime.max.time()),
                timezone.get_current_timezone(),
            )
            queryset = queryset.filter(timestamp__lte=end_of_day)
        except ValueError:
            pass

    return queryset


def summarize_offline_conflict_logs(queryset):
    rows = list(queryset[:500])
    action_counts = {'retry': 0, 'remap': 0, 'cancel': 0}
    trend_map = {}
    register_counts = {}
    actor_counts = {}

    for entry in rows:
        action_name = (entry.action or '').replace('pos.offline_conflicts.', '')
        if action_name in action_counts:
            action_counts[action_name] += 1

        day_key = timezone.localtime(entry.timestamp).date().isoformat() if entry.timestamp else ''
        if day_key:
            trend_map.setdefault(day_key, {'retry': 0, 'remap': 0, 'cancel': 0})
            if action_name in action_counts:
                trend_map[day_key][action_name] += 1

        details = entry.details or ''
        register_match = re.search(r'Register:\s([^.]*)\.', details)
        if register_match:
            register_label = register_match.group(1).strip()
            if register_label:
                register_counts[register_label] = register_counts.get(register_label, 0) + 1

        actor_label = (
            entry.user.name
            or entry.user.username
            or entry.user.email
            or entry.user.id
        ) if entry.user else 'System'
        actor_counts[actor_label] = actor_counts.get(actor_label, 0) + 1

    total = len(rows)
    top_register = sorted(register_counts.items(), key=lambda item: item[1], reverse=True)
    top_actor = sorted(actor_counts.items(), key=lambda item: item[1], reverse=True)
    trend_rows = []
    for date_key in sorted(trend_map.keys())[-7:]:
        counts = trend_map[date_key]
        trend_rows.append({
            'date': date_key,
            'retry': counts['retry'],
            'remap': counts['remap'],
            'cancel': counts['cancel'],
            'total': counts['retry'] + counts['remap'] + counts['cancel'],
        })

    return {
        'total': total,
        'retryCount': action_counts['retry'],
        'remapCount': action_counts['remap'],
        'cancelCount': action_counts['cancel'],
        'remapRate': round((action_counts['remap'] / total) * 100) if total else 0,
        'topRegister': {
            'label': top_register[0][0],
            'count': top_register[0][1],
        } if top_register else None,
        'topActor': {
            'label': top_actor[0][0],
            'count': top_actor[0][1],
        } if top_actor else None,
        'trend': trend_rows,
    }


def resolve_requested_role(requested_role, request_user):
    role = requested_role or User.ROLE_CUSTOMER
    valid_roles = {choice[0] for choice in User.ROLE_CHOICES}

    if role not in valid_roles:
        return None, Response(
            {
                'success': False,
                'message': f'Invalid role. Allowed roles: {", ".join(sorted(valid_roles))}.'
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    if role in PRIVILEGED_ROLES and not is_admin_user(request_user):
        return None, Response(
            {
                'success': False,
                'message': 'Only admins can create staff or admin users.',
            },
            status=status.HTTP_403_FORBIDDEN,
        )

    return role, None


def ensure_staff_detail(user, data):
    if user.role not in PRIVILEGED_ROLES:
        return None

    defaults = {
        'salary': data.get('salary', 0) or 0,
        'join_date': data.get('join_date'),
        'status': data.get('status', 'Active'),
        'position': data.get('position', ''),
        'department': data.get('department', ''),
    }
    staff_detail, _ = StaffDetail.objects.get_or_create(user=user, defaults=defaults)
    return staff_detail


def is_staff_or_admin_user(user):
    return bool(
        user
        and user.is_authenticated
        and (
            user.is_superuser
            or user.role in PRIVILEGED_ROLES
        )
    )


def get_setting_value(key, default=None):
    row = Setting.objects.filter(key=key).values_list('value', flat=True).first()
    if row is None:
        return default

    try:
        return json.loads(row)
    except (TypeError, json.JSONDecodeError):
        return row


def get_checkout_settings():
    return {
        'tax_rate': float(get_setting_value('taxRate', 7) or 0),
        'flat_rate_shipping': float(get_setting_value('flatRateShipping', 15000) or 0),
        'free_shipping_threshold': float(get_setting_value('freeShippingThreshold', 500000) or 0),
    }


def get_active_flash_sale_price(product):
    flash_sale = (
        FlashSale.objects
        .filter(
            product=product,
            is_active=True,
        )
        .filter(
            Q(start_time__isnull=True) | Q(start_time__lte=timezone.now()),
            Q(end_time__isnull=True) | Q(end_time__gte=timezone.now()),
        )
        .order_by('-start_time', 'id')
        .first()
    )
    if flash_sale and flash_sale.discount_price is not None:
        return float(flash_sale.discount_price)
    return float(product.price or 0)


def calculate_coupon_discount_or_raise(code, subtotal):
    normalized_code = (code or '').strip()
    if not normalized_code:
        return None, 0.0

    coupon = Coupon.objects.filter(code=normalized_code, is_active=True).first()
    if not coupon:
        raise ValidationError({'couponCode': 'Invalid or expired coupon.'})

    if coupon.expiry_date and coupon.expiry_date < timezone.now():
        raise ValidationError({'couponCode': 'This coupon has expired.'})

    if coupon.min_spend and subtotal < float(coupon.min_spend or 0):
        raise ValidationError({
            'couponCode': f'Minimum spend of ฿{float(coupon.min_spend or 0):,.0f} required.'
        })

    if coupon.type == 'percentage':
        discount = subtotal * (float(coupon.value or 0) / 100)
    else:
        discount = float(coupon.value or 0)

    return coupon, round(max(0.0, discount), 2)


def calculate_manual_discount_or_raise(raw_discount, subtotal):
    if not raw_discount:
        return {
            'type': 'percentage',
            'value': 0.0,
            'amount': 0.0,
        }

    if not isinstance(raw_discount, dict):
        raise ValidationError({'manualDiscount': 'Manual discount must be an object.'})

    discount_type = str(raw_discount.get('type') or 'percentage').strip().lower()
    if discount_type not in {'percentage', 'fixed'}:
        raise ValidationError({'manualDiscount': 'Manual discount type must be percentage or fixed.'})

    raw_value = raw_discount.get('value', 0)
    try:
        value = float(raw_value or 0)
    except (TypeError, ValueError):
        raise ValidationError({'manualDiscount': 'Manual discount value must be numeric.'})

    if value < 0:
        raise ValidationError({'manualDiscount': 'Manual discount value must be zero or greater.'})

    if discount_type == 'percentage':
        discount_amount = subtotal * (value / 100)
    else:
        discount_amount = value

    return {
        'type': discount_type,
        'value': value,
        'amount': round(min(max(0.0, discount_amount), subtotal), 2),
    }


def resolve_points_redemption_or_raise(raw_requested_points, customer, total_before_points):
    if raw_requested_points in (None, ''):
        requested_points = 0
    else:
        try:
            if isinstance(raw_requested_points, bool):
                raise TypeError
            if isinstance(raw_requested_points, int):
                requested_points = raw_requested_points
            elif isinstance(raw_requested_points, float):
                if not raw_requested_points.is_integer():
                    raise ValueError
                requested_points = int(raw_requested_points)
            elif isinstance(raw_requested_points, str):
                cleaned_points = raw_requested_points.strip()
                if not re.fullmatch(r'-?\d+', cleaned_points):
                    raise ValueError
                requested_points = int(cleaned_points)
            else:
                raise TypeError
        except (TypeError, ValueError):
            raise ValidationError({'pointsToRedeem': 'Points redeemed must be a whole number.'})

    if not requested_points:
        return 0

    if not customer:
        raise ValidationError({'pointsToRedeem': 'Only signed-in customers can redeem points.'})
    if requested_points < 0:
        raise ValidationError({'pointsToRedeem': 'Points redeemed must be zero or greater.'})
    if requested_points > int(customer.points or 0):
        raise ValidationError({'pointsToRedeem': 'Insufficient loyalty points.'})
    if requested_points > total_before_points:
        raise ValidationError({'pointsToRedeem': 'Redeemed points cannot exceed the payable total.'})
    return requested_points


def prepare_order_items_or_raise(items_data):
    if not isinstance(items_data, list) or not items_data:
        raise ValidationError({'items': 'At least one order item is required.'})

    prepared_items = []
    subtotal = 0.0

    for item in items_data:
        prod_id = item.get('id') or item.get('product_id')
        if not prod_id:
            raise ValidationError({'items': 'Every order item must include a product id.'})

        try:
            qty = int(item.get('quantity', 1))
        except (TypeError, ValueError):
            raise ValidationError({'items': f'Invalid quantity for product {prod_id}.'})

        if qty <= 0:
            raise ValidationError({'items': f'Quantity must be positive for product {prod_id}.'})

        try:
            product = Product.objects.select_for_update().get(id=prod_id)
        except Product.DoesNotExist:
            raise ValidationError({'items': f'Product {prod_id} does not exist.'})

        variant = None
        var_id = item.get('variantId') or item.get('variant_id')
        if var_id:
            try:
                variant = ProductVariant.objects.select_for_update().get(id=var_id, product=product)
            except ProductVariant.DoesNotExist:
                raise ValidationError({'items': f'Variant {var_id} does not exist for product {prod_id}.'})

        available_stock = int(product.stock or 0)
        if variant is not None:
            available_stock = min(available_stock, int(variant.stock or 0))

        if qty > available_stock:
            raise ValidationError({'items': f'Insufficient stock for product {product.name or product.id}.'})

        unit_price = get_active_flash_sale_price(product)
        if variant is not None:
            unit_price += float(variant.price_modifier or 0)

        subtotal += unit_price * qty
        prepared_items.append({
            'product': product,
            'variant': variant,
            'quantity': qty,
            'name': product.name or item.get('name', ''),
            'price': unit_price,
            'cost_price': float(product.cost_price or 0),
            'selectedColor': item.get('selectedColor', ''),
            'selectedSize': item.get('selectedSize', ''),
            'serialNumbers': item.get('serialNumbers', []),
        })

    return prepared_items, round(subtotal, 2)


def build_order_pricing_or_raise(data, prepared_items, customer):
    subtotal = round(sum(item['price'] * item['quantity'] for item in prepared_items), 2)
    delivery_method = data.get('deliveryMethod') or 'shipping'
    checkout_settings = get_checkout_settings()
    shipping_fee = 0.0
    if delivery_method != 'pickup':
        shipping_fee = float(checkout_settings['flat_rate_shipping'])
        threshold = float(checkout_settings['free_shipping_threshold'])
        if threshold > 0 and subtotal >= threshold:
            shipping_fee = 0.0

    manual_discount = calculate_manual_discount_or_raise(
        data.get('manualDiscount') or {
            'type': data.get('manualDiscountType'),
            'value': data.get('manualDiscountValue'),
        },
        subtotal,
    )
    taxable_subtotal = max(0.0, subtotal - manual_discount['amount'])
    vat = round(taxable_subtotal * (float(checkout_settings['tax_rate']) / 100), 2)
    coupon, coupon_discount = calculate_coupon_discount_or_raise(data.get('couponCode'), taxable_subtotal)

    total_discount = round(manual_discount['amount'] + coupon_discount, 2)
    total_before_points = round(max(0.0, taxable_subtotal + shipping_fee + vat - coupon_discount), 2)
    raw_requested_points = data.get('points_redeemed')
    if raw_requested_points in (None, ''):
        raw_requested_points = data.get('pointsToRedeem')
    points_redeemed = resolve_points_redemption_or_raise(raw_requested_points, customer, total_before_points)
    order_total = round(max(0.0, total_before_points - points_redeemed), 2)

    return {
        'subtotal': subtotal,
        'shippingFee': round(shipping_fee, 2),
        'tax': vat,
        'taxRate': float(checkout_settings['tax_rate']),
        'manualDiscount': manual_discount,
        'coupon': coupon,
        'couponDiscount': round(coupon_discount, 2),
        'discount': total_discount,
        'pointsRedeemed': points_redeemed,
        'total': order_total,
    }


def get_shift_scope(request):
    register_label = (request.query_params.get('register') or request.data.get('register_label') or request.data.get('registerLabel') or '').strip()
    queryset = Shift.objects.filter(status='Open', user=request.user)
    if register_label:
        queryset = queryset.filter(register_label=register_label)
    return queryset, register_label


def build_public_order_payload(order):
    serialized = OrderSerializer(order).data
    allowed_fields = {
        'id',
        'date',
        'total',
        'status',
        'trackingNumber',
        'deliveryMethod',
        'paymentMethod',
        'items',
        'customer_name',
        'discount',
        'points_redeemed',
        'couponCode',
    }
    payload = {key: serialized[key] for key in allowed_fields if key in serialized}
    payload['trackingAccessRequired'] = True
    return payload


class IsAdminRole(BasePermission):
    def has_permission(self, request, view):
        return is_admin_user(request.user)


class IsStaffOrAdminRole(BasePermission):
    def has_permission(self, request, view):
        return is_staff_or_admin_user(request.user)


class IsAdminWritePublicRead(BasePermission):
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return is_admin_user(request.user)


class IsAdminWriteStaffRead(BasePermission):
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return is_staff_or_admin_user(request.user)
        return is_admin_user(request.user)


class AuditLogPagination(PageNumberPagination):
    page_size = 5
    page_size_query_param = 'page_size'
    max_page_size = 100

class BatchViewSet(viewsets.ModelViewSet):
    queryset = Batch.objects.all()
    serializer_class = BatchSerializer
    permission_classes = [IsAdminWriteStaffRead]
    lookup_field = 'id'

class RawMaterialViewSet(viewsets.ModelViewSet):
    queryset = RawMaterial.objects.all()
    serializer_class = RawMaterialSerializer
    permission_classes = [IsAdminWriteStaffRead]
    lookup_field = 'id'

class StaffDetailViewSet(viewsets.ModelViewSet):
    queryset = StaffDetail.objects.select_related('user').all()
    serializer_class = StaffDetailSerializer
    permission_classes = [IsAuthenticated]
    lookup_field = 'user_id'

    def list(self, request, *args, **kwargs):
        require_admin_user(request)
        staffs = self.get_queryset()
        res = []
        for s in staffs:
            res.append({
                'id': s.user.id,
                'name': s.user.name or s.user.username,
                'email': s.user.email,
                'role': s.user.role,
                'phone': s.user.phone,
                'salary': s.salary,
                'join_date': s.join_date,
                'status': s.status,
                'position': s.position,
                'department': s.department
            })
        return Response(res)

    def create(self, request, *args, **kwargs):
        require_admin_user(request)
        import uuid
        data = request.data
        email = data.get('email', f"staff_{uuid.uuid4().hex[:6]}@example.com")
        role, error_response = resolve_requested_role(data.get('role', User.ROLE_STAFF), request.user)
        if error_response:
            return error_response
        
        # 1. Create User
        user = User.objects.create_user(
            id=str(uuid.uuid4()),
            username=email,
            email=email,
            password=data.get('password', '123456'),
            name=data.get('name'),
            phone=data.get('phone'),
            role=role
        )
        
        # 2. Create StaffDetail
        staff_detail = StaffDetail.objects.create(
            user=user,
            salary=data.get('salary', 0),
            join_date=data.get('join_date'),
            status=data.get('status', 'Active'),
            position=data.get('position', ''),
            department=data.get('department', '')
        )
        create_audit_log(
            request,
            'staff.created',
            describe_staff_change(user, 'created'),
        )
        
        return Response({'success': True, 'id': user.id}, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        require_admin_user(request)
        instance = self.get_object()
        user = instance.user
        data = request.data
        
        new_email = data.get('email')
        if new_email and new_email != user.email:
            if User.objects.filter(email=new_email).exclude(id=user.id).exists():
                 return Response({'success': False, 'message': 'Email already exists'}, status=status.HTTP_400_BAD_REQUEST)

        # Update User
        user.name = data.get('name', user.name)
        if new_email:
             user.email = new_email
             user.username = new_email
             
        user.phone = data.get('phone', user.phone)
        requested_role = data.get('role', user.role)
        role, error_response = resolve_requested_role(requested_role, request.user)
        if error_response:
            return error_response
        user.role = role
        if data.get('password'):
            user.set_password(data.get('password'))
        user.save()
        
        # Update Staff
        instance.salary = data.get('salary', instance.salary)
        instance.join_date = data.get('join_date', instance.join_date)
        instance.status = data.get('status', instance.status)
        instance.position = data.get('position', instance.position)
        instance.department = data.get('department', instance.department)
        instance.save()
        create_audit_log(
            request,
            'staff.updated',
            describe_staff_change(user, 'updated'),
        )
        
        return Response({'success': True})
        
    def destroy(self, request, *args, **kwargs):
        require_admin_user(request)
        instance = self.get_object()
        user = instance.user
        details = describe_staff_change(user, 'deleted')
        instance.delete()
        user.delete() # Cascade
        create_audit_log(
            request,
            'staff.deleted',
            details,
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class CouponViewSet(viewsets.ModelViewSet):
    queryset = Coupon.objects.all().order_by('code', 'id')
    serializer_class = CouponSerializer
    permission_classes = [IsAdminWritePublicRead]
    lookup_field = 'id'

    def perform_create(self, serializer):
        instance = serializer.save()
        create_audit_log(
            self.request,
            'coupons.created',
            describe_coupon_change(instance, 'created'),
        )

    def perform_update(self, serializer):
        instance = serializer.save()
        create_audit_log(
            self.request,
            'coupons.updated',
            describe_coupon_change(instance, 'updated'),
        )

    def perform_destroy(self, instance):
        details = describe_coupon_change(instance, 'deleted')
        instance.delete()
        create_audit_log(
            self.request,
            'coupons.deleted',
            details,
        )


class DeliveryZoneViewSet(viewsets.ModelViewSet):
    queryset = DeliveryZone.objects.all()
    serializer_class = DeliveryZoneSerializer
    permission_classes = [IsAdminWritePublicRead]
    lookup_field = 'id'

    def perform_create(self, serializer):
        instance = serializer.save()
        create_audit_log(
            self.request,
            'delivery_zones.created',
            describe_delivery_zone_change(instance, 'created'),
        )

    def perform_update(self, serializer):
        instance = serializer.save()
        create_audit_log(
            self.request,
            'delivery_zones.updated',
            describe_delivery_zone_change(instance, 'updated'),
        )

    def perform_destroy(self, instance):
        details = describe_delivery_zone_change(instance, 'deleted')
        instance.delete()
        create_audit_log(
            self.request,
            'delivery_zones.deleted',
            details,
        )


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AuditLog.objects.select_related('user').all().order_by('-timestamp', '-id')
    serializer_class = AuditLogSerializer
    permission_classes = [IsAuthenticated, IsAdminRole]
    pagination_class = AuditLogPagination

    def get_queryset(self):
        queryset = super().get_queryset()
        scope = (self.request.query_params.get('scope') or '').strip()
        action = (self.request.query_params.get('action') or '').strip()
        search = (self.request.query_params.get('search') or '').strip()
        actor = (self.request.query_params.get('actor') or '').strip()
        days = (self.request.query_params.get('days') or '').strip()
        date_from = (self.request.query_params.get('date_from') or '').strip()
        date_to = (self.request.query_params.get('date_to') or '').strip()
        ordering = (self.request.query_params.get('ordering') or '').strip()

        valid_scopes = {
            'products',
            'categories',
            'flash_sales',
            'knowledge_base',
            'settings',
            'staff',
            'coupons',
            'delivery_zones',
        }

        if scope in valid_scopes:
            queryset = queryset.filter(action__startswith=f'{scope}.')

        if action:
            queryset = queryset.filter(action=action)

        if search:
            queryset = queryset.filter(
                Q(action__icontains=search)
                | Q(details__icontains=search)
                | Q(user__name__icontains=search)
                | Q(user__email__icontains=search)
                | Q(user__username__icontains=search)
            )

        if actor:
            if actor.lower() == 'system':
                queryset = queryset.filter(user__isnull=True)
            else:
                queryset = queryset.filter(
                    Q(user__id__icontains=actor)
                    | Q(user__name__icontains=actor)
                    | Q(user__email__icontains=actor)
                    | Q(user__username__icontains=actor)
                )

        if days:
            try:
                day_count = int(days)
            except ValueError:
                day_count = 0

            if day_count > 0:
                queryset = queryset.filter(
                    timestamp__gte=timezone.now() - timedelta(days=day_count)
                )

        if date_from:
            try:
                parsed_date_from = datetime.strptime(date_from, '%Y-%m-%d').date()
                start_of_day = timezone.make_aware(
                    datetime.combine(parsed_date_from, datetime.min.time()),
                    timezone.get_current_timezone(),
                )
                queryset = queryset.filter(timestamp__gte=start_of_day)
            except ValueError:
                pass

        if date_to:
            try:
                parsed_date_to = datetime.strptime(date_to, '%Y-%m-%d').date()
                end_of_day = timezone.make_aware(
                    datetime.combine(parsed_date_to, datetime.max.time()),
                    timezone.get_current_timezone(),
                )
                queryset = queryset.filter(timestamp__lte=end_of_day)
            except ValueError:
                pass

        if ordering == 'timestamp':
            queryset = queryset.order_by('timestamp', 'id')
        elif ordering == '-timestamp':
            queryset = queryset.order_by('-timestamp', '-id')

        return queryset

    @action(detail=False, methods=['get'], url_path='export')
    def export(self, request):
        export_format = (request.query_params.get('export_format') or 'json').strip().lower()
        queryset = self.filter_queryset(self.get_queryset())
        rows = self.get_serializer(queryset, many=True).data
        date_stamp = timezone.now().strftime('%Y-%m-%d')

        if export_format == 'csv':
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = f'attachment; filename="prostore-audit-logs-{date_stamp}.csv"'
            writer = csv.writer(response)
            writer.writerow(['timestamp', 'action', 'details', 'userName', 'ip_address'])
            for row in rows:
                writer.writerow([
                    row.get('timestamp', ''),
                    row.get('action', ''),
                    row.get('details', ''),
                    row.get('userName') or 'System',
                    row.get('ip_address', ''),
                ])
            return response

        response = HttpResponse(
            json.dumps(rows, indent=2),
            content_type='application/json',
        )
        response['Content-Disposition'] = f'attachment; filename="prostore-audit-logs-{date_stamp}.json"'
        return response


@api_view(['GET', 'POST'])
@permission_classes([IsStaffOrAdminRole])
def offline_conflict_history(request):
    if request.method == 'GET':
        export_format = (request.query_params.get('export_format') or '').strip().lower()
        queryset = build_offline_conflict_history_queryset(request)
        paginate = request.query_params.get('page') or request.query_params.get('page_size')
        if paginate and export_format not in {'csv', 'json'}:
            paginator = AuditLogPagination()
            page = paginator.paginate_queryset(queryset, request)
            serializer = AuditLogSerializer(page, many=True)
            return paginator.get_paginated_response(serializer.data)

        rows = AuditLogSerializer(queryset[:100], many=True).data
        if export_format == 'csv':
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = f'attachment; filename="offline-conflict-history-{timezone.now().strftime("%Y-%m-%d")}.csv"'
            writer = csv.writer(response)
            writer.writerow(['timestamp', 'action', 'details', 'userName', 'ip_address'])
            for row in rows:
                writer.writerow([
                    row.get('timestamp', ''),
                    row.get('action', ''),
                    row.get('details', ''),
                    row.get('userName') or 'System',
                    row.get('ip_address', ''),
                ])
            return response
        if export_format == 'json':
            response = HttpResponse(
                json.dumps(rows, indent=2),
                content_type='application/json',
            )
            response['Content-Disposition'] = f'attachment; filename="offline-conflict-history-{timezone.now().strftime("%Y-%m-%d")}.json"'
            return response
        return Response(rows)

    order_id = (request.data.get('orderId') or '').strip()
    if not order_id:
        return Response({'orderId': ['Order id is required.']}, status=status.HTTP_400_BAD_REQUEST)

    action_type = (request.data.get('actionType') or '').strip().lower()
    if action_type not in {'retry', 'cancel', 'remap'}:
        return Response({'actionType': ['Action type must be retry, cancel, or remap.']}, status=status.HTTP_400_BAD_REQUEST)

    register_label = (request.data.get('registerLabel') or '').strip()
    notes = (request.data.get('notes') or '').strip()
    conflict_id = (request.data.get('conflictId') or '').strip()
    serial_numbers = request.data.get('serialNumbers') or []
    if not isinstance(serial_numbers, list):
        return Response({'serialNumbers': ['Serial numbers must be a list.']}, status=status.HTTP_400_BAD_REQUEST)

    details = build_offline_conflict_log_details(
        action_type,
        order_id,
        register_label=register_label,
        notes=' '.join(part for part in [f'Conflict: {conflict_id}' if conflict_id else '', notes] if part),
        serial_numbers=[str(value).strip() for value in serial_numbers if str(value).strip()],
    )
    create_audit_log(request, f'pos.offline_conflicts.{action_type}', details)
    return Response(AuditLogSerializer(AuditLog.objects.latest('id')).data, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsStaffOrAdminRole])
def offline_conflict_analytics(request):
    queryset = build_offline_conflict_history_queryset(request)
    return Response({
        'success': True,
        'data': summarize_offline_conflict_logs(queryset),
    })

class ShiftViewSet(viewsets.ModelViewSet):
    queryset = Shift.objects.select_related('user').prefetch_related('orders').all()
    serializer_class = ShiftSerializer
    permission_classes = [IsStaffOrAdminRole]
    lookup_field = 'id'

    def get_queryset(self):
        queryset = super().get_queryset().order_by('-start_time', '-id')
        if is_admin_user(self.request.user):
            return queryset
        return queryset.filter(user=self.request.user)

@api_view(['GET'])
@permission_classes([IsStaffOrAdminRole])
def current_shift(request):
    scoped_shifts, _register_label = get_shift_scope(request)
    shift = scoped_shifts.order_by('-start_time').first()
    if shift:
        return Response(ShiftSerializer(shift).data)
    return Response(None)

@api_view(['POST'])
@permission_classes([IsStaffOrAdminRole])
def open_shift(request):
    scoped_shifts, register_label = get_shift_scope(request)
    scoped_shifts.update(status='Closed', end_time=timezone.now())

    shift = Shift.objects.create(
        id=f"SH-{uuid.uuid4().hex[:8]}",
        user=request.user,
        register_label=register_label or 'Register 1',
        start_time=timezone.now(),
        starting_cash=request.data.get('starting_cash') or request.data.get('startingCash') or 0,
        status='Open'
    )
    return Response({'success': True, 'shift': ShiftSerializer(shift).data})

@api_view(['POST'])
@permission_classes([IsStaffOrAdminRole])
def close_shift(request):
    from django.db.models import Sum
    scoped_shifts, _register_label = get_shift_scope(request)
    shift = scoped_shifts.order_by('-start_time').first()
    if not shift:
        return Response({'success': False, 'message': 'No open shift to close.'}, status=400)
    
    shift.status = 'Closed'
    shift.end_time = timezone.now()
    shift.actual_cash = request.data.get('actual_cash') or request.data.get('actualCash') or 0
    
    # Sum order totals safely using database aggregation
    total_orders_sum = Order.objects.filter(shift=shift).aggregate(Sum('total'))['total__sum'] or 0
    shift.ending_cash = shift.starting_cash + total_orders_sum
    shift.notes = request.data.get('notes', '')
    shift.save()
    
    return Response({'success': True, 'shift': ShiftSerializer(shift).data})


@api_view(['POST'])
@permission_classes([IsStaffOrAdminRole])
def order_quote(request):
    data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
    customer_id = data.get('customer_id') or data.get('customerId')
    customer = None

    if customer_id and customer_id != 'guest':
        customer = User.objects.filter(id=customer_id, role=User.ROLE_CUSTOMER).first()

    from django.db import transaction

    with transaction.atomic():
        prepared_items, _subtotal = prepare_order_items_or_raise(request.data.get('items', []))
        pricing = build_order_pricing_or_raise(data, prepared_items, customer)

    return Response({
        'success': True,
        'quote': {
            'subtotal': pricing['subtotal'],
            'shippingFee': pricing['shippingFee'],
            'tax': pricing['tax'],
            'taxRate': pricing['taxRate'],
            'discount': pricing['discount'],
            'manualDiscount': pricing['manualDiscount'],
            'couponDiscount': pricing['couponDiscount'],
            'couponCode': pricing['coupon'].code if pricing['coupon'] else '',
            'pointsRedeemed': pricing['pointsRedeemed'],
            'total': pricing['total'],
        }
    })

@api_view(['GET'])
@permission_classes([IsStaffOrAdminRole])
def manager_analytics(request):
    from django.db.models import Sum, Count, Avg, F
    from django.db.models.functions import TruncDate
    import datetime
    
    # Handle range
    time_range = request.query_params.get('range', '30days')
    days = 30
    if time_range == '7days': days = 7
    elif time_range == '90days': days = 90
    
    start_date = timezone.now() - datetime.timedelta(days=days)
    orders = Order.objects.filter(date__gte=start_date)
    
    # 1. Key Metrics (Aggregated in DB)
    metrics = orders.aggregate(
        total_revenue=Sum('total'),
        order_count=Count('id'),
        avg_order=Avg('total'),
        unique_customers=Count('customer', distinct=True)
    )
    
    total_revenue = metrics['total_revenue'] or 0
    total_orders = metrics['order_count'] or 0
    avg_order = metrics['avg_order'] or 0
    customers = metrics['unique_customers'] or 0
    
    # 2. Margins by Category
    from .models import OrderItem
    margins = OrderItem.objects.filter(order__date__gte=start_date).values(
        category=F('product__category')
    ).annotate(
        total_revenue=Sum(F('price') * F('quantity')),
        total_cost=Sum(F('cost_price') * F('quantity'))
    )
    
    margins_data = []
    for m in margins:
        cat = m['category'] or 'Uncategorized'
        margins_data.append({
            'category': cat,
            'total_revenue': m['total_revenue'] or 0,
            'total_profit': (m['total_revenue'] or 0) - (m['total_cost'] or 0)
        })

    # 3. Turnover (Top selling products)
    turnover = OrderItem.objects.filter(order__date__gte=start_date).values(
        pid=F('product_id'),
        pname=F('name')
    ).annotate(
        units_sold=Sum('quantity'),
        current_stock=F('product__stock')
    ).order_by('-units_sold')[:10]
    
    turnover_data: list = []
    for t in turnover:
        turnover_data.append({
            'name': t['pname'],
            'units_sold': t['units_sold'],
            'current_stock': max(0, t['current_stock'] or 0)
        })

    # 4. Daily Sales Trend
    daily = orders.annotate(day=TruncDate('date')).values('day').annotate(
        revenue=Sum('total'),
        orders=Count('id')
    ).order_by('day')
    
    daily_sales = []
    # Fill gaps for visually consistent charts
    date_map = {d['day']: d for d in daily}
    for i in range(days):
        curr_date = (start_date + datetime.timedelta(days=i+1)).date()
        entry = date_map.get(curr_date)
        daily_sales.append({
            'date': curr_date.isoformat(),
            'revenue': entry['revenue'] if entry else 0,
            'order_count': entry['orders'] if entry else 0
        })

    return Response({
        'success': True,
        'data': {
            'revenue': {'total': total_revenue, 'trend': 15},
            'orders': {'total': total_orders, 'trend': 8},
            'avgOrderValue': {'total': avg_order, 'trend': 5},
            'customers': {'total': customers, 'trend': 12},
            'margins': margins_data,
            'turnover': turnover_data,
            'dailySales': daily_sales
        }
    })
# (datetime imported via django.utils.timezone above — no separate import needed)

def _sync_user_addresses(user, addresses_payload):
    if not isinstance(addresses_payload, list):
        raise ValidationError({'addresses': 'Addresses must be an array.'})

    existing_by_id = {address.id: address for address in user.addresses.all()}
    retained_ids = set()

    for raw_address in addresses_payload:
        if not isinstance(raw_address, dict):
            raise ValidationError({'addresses': 'Each address must be an object.'})

        address_id = raw_address.get('id')
        address_line = (raw_address.get('address') or '').strip()
        city = (raw_address.get('city') or '').strip()
        district = (raw_address.get('state') or raw_address.get('district') or '').strip()
        is_default_shipping = bool(raw_address.get('isDefaultShipping'))
        is_default_billing = bool(raw_address.get('isDefaultBilling'))
        is_default = bool(is_default_shipping or is_default_billing)

        if not address_line:
            raise ValidationError({'addresses': 'Each address must include an address line.'})

        if address_id and address_id in existing_by_id:
            address = existing_by_id[address_id]
            address.address = address_line
            address.city = city
            address.district = district
            address.is_default = is_default
            address.is_default_shipping = is_default_shipping
            address.is_default_billing = is_default_billing
            address.save(update_fields=['address', 'city', 'district', 'is_default', 'is_default_shipping', 'is_default_billing'])
            retained_ids.add(address.id)
            continue

        created = UserAddress.objects.create(
            user=user,
            address=address_line,
            city=city,
            district=district,
            is_default=is_default,
            is_default_shipping=is_default_shipping,
            is_default_billing=is_default_billing,
        )
        retained_ids.add(created.id)

    if retained_ids:
        shipping_defaults = user.addresses.filter(id__in=retained_ids, is_default_shipping=True)
        if shipping_defaults.count() > 1:
            first_shipping = shipping_defaults.first()
            shipping_defaults.exclude(id=first_shipping.id).update(is_default_shipping=False)

        billing_defaults = user.addresses.filter(id__in=retained_ids, is_default_billing=True)
        if billing_defaults.count() > 1:
            first_billing = billing_defaults.first()
            billing_defaults.exclude(id=first_billing.id).update(is_default_billing=False)

    user.addresses.exclude(id__in=retained_ids).delete()

@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
def current_user_view(request):
    if request.method == 'PATCH':
        data = request.data if isinstance(request.data, dict) else {}
        user = request.user
        update_fields = []

        if 'name' in data:
            user.name = data.get('name') or user.name
            update_fields.append('name')

        if 'phone' in data:
            user.phone = data.get('phone') or ''
            update_fields.append('phone')

        if 'wishlist' in data:
            wishlist = data.get('wishlist')
            if not isinstance(wishlist, list) or any(not isinstance(item, str) for item in wishlist):
                raise ValidationError({'wishlist': 'Wishlist must be an array of product ids.'})
            user.wishlist = json.dumps(wishlist)
            update_fields.append('wishlist')

        if update_fields:
            user.save(update_fields=update_fields)

        if 'addresses' in data:
            _sync_user_addresses(user, data.get('addresses'))

        user.refresh_from_db()

    return Response({
        'success': True,
        'user': UserSerializer(user if request.method == 'PATCH' else request.user).data
    })

@api_view(['GET'])
@permission_classes([IsStaffOrAdminRole])
def customers_view(request):
    customer_rows = (
        User.objects
        .filter(role='customer')
        .annotate(
            total_spent=Sum('orders__total'),
            orders_count=Count('orders', distinct=True),
            last_order_date=Max('orders__date'),
        )
        .order_by('name', 'email')
    )

    customers = []
    for customer in customer_rows:
        total_spent = float(customer.total_spent or 0)
        orders_count = int(customer.orders_count or 0)

        if total_spent >= 10000:
            segment = 'VIP'
        elif orders_count == 0:
            segment = 'Risk'
        elif orders_count == 1:
            segment = 'New'
        else:
            segment = 'Regular'

        customers.append({
            'id': customer.id,
            'name': customer.name or customer.username or customer.email or 'Customer',
            'email': customer.email or '',
            'phone': customer.phone or '',
            'totalSpent': total_spent,
            'ordersCount': orders_count,
            'lastOrderDate': customer.last_order_date.isoformat() if customer.last_order_date else '-',
            'segment': segment,
            'points': customer.points or 0,
            'notes': '',
            'tags': [],
        })

    return Response(customers)

class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsAdminWritePublicRead]
    lookup_field = 'id'

    def perform_create(self, serializer):
        instance = serializer.save()
        create_audit_log(
            self.request,
            'categories.created',
            describe_category_change(instance, 'created'),
        )

    def perform_update(self, serializer):
        instance = serializer.save()
        create_audit_log(
            self.request,
            'categories.updated',
            describe_category_change(instance, 'updated'),
        )

    def perform_destroy(self, instance):
        details = describe_category_change(instance, 'deleted')
        instance.delete()
        create_audit_log(
            self.request,
            'categories.deleted',
            details,
        )

class FlashSaleViewSet(viewsets.ModelViewSet):
    queryset = FlashSale.objects.all()
    serializer_class = FlashSaleSerializer
    permission_classes = [IsAdminWritePublicRead]
    lookup_field = 'id'

    def perform_create(self, serializer):
        instance = serializer.save()
        create_audit_log(
            self.request,
            'flash_sales.created',
            describe_flash_sale_change(instance, 'created'),
        )

    def perform_update(self, serializer):
        instance = serializer.save()
        create_audit_log(
            self.request,
            'flash_sales.updated',
            describe_flash_sale_change(instance, 'updated'),
        )

    def perform_destroy(self, instance):
        details = describe_flash_sale_change(instance, 'deleted')
        instance.delete()
        create_audit_log(
            self.request,
            'flash_sales.deleted',
            details,
        )

class SettingViewSet(viewsets.ModelViewSet):
    queryset = Setting.objects.all()
    serializer_class = SettingSerializer
    permission_classes = [IsAdminWritePublicRead]
    lookup_field = 'key'

    def create(self, request, *args, **kwargs):
        response = super().create(request, *args, **kwargs)
        if response.status_code == status.HTTP_201_CREATED:
            created_key = response.data.get('key') or request.data.get('key')
            if created_key:
                create_audit_log(
                    request,
                    'settings.created',
                    describe_setting_change(created_key, created=True),
                )
        return response

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        data = request.data.copy()
        data['key'] = instance.key

        serializer = self.get_serializer(instance, data=data, partial=True)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        create_audit_log(
            request,
            'settings.updated',
            describe_setting_change(instance.key),
        )
        return Response(serializer.data)

class KnowledgeBaseViewSet(viewsets.ModelViewSet):
    queryset = KnowledgeBase.objects.all()
    serializer_class = KnowledgeBaseSerializer
    permission_classes = [IsAdminWritePublicRead]
    lookup_field = 'id'

    def perform_create(self, serializer):
        instance = serializer.save()
        create_audit_log(
            self.request,
            'knowledge_base.created',
            describe_knowledge_base_change(instance, 'created'),
        )

    def perform_update(self, serializer):
        instance = serializer.save()
        create_audit_log(
            self.request,
            'knowledge_base.updated',
            describe_knowledge_base_change(instance, 'updated'),
        )

    def perform_destroy(self, instance):
        details = describe_knowledge_base_change(instance, 'deleted')
        instance.delete()
        create_audit_log(
            self.request,
            'knowledge_base.deleted',
            details,
        )

class SerialNumberViewSet(viewsets.ModelViewSet):
    queryset = SerialNumber.objects.all()
    serializer_class = SerialNumberSerializer
    permission_classes = [IsAdminWriteStaffRead]
    lookup_field = 'id'

    def get_queryset(self):
        product_id = self.request.query_params.get('product_id')
        status = self.request.query_params.get('status')
        qs = SerialNumber.objects.all()
        if product_id:
            qs = qs.filter(product_id=product_id)
        if status:
            qs = qs.filter(status=status)
        return qs

@api_view(['POST'])
@permission_classes([AllowAny])
def validate_coupon(request):
    code = request.data.get('code')
    raw_cart_total = request.data.get('cartTotal', 0)
    try:
        cart_total = float(raw_cart_total)
    except (TypeError, ValueError):
        return Response({'valid': False, 'message': 'Cart total must be a number'}, status=400)
    
    coupon = Coupon.objects.filter(code=code, is_active=True).first()
    
    if not coupon:
        return Response({'valid': False, 'message': 'Invalid or expired coupon'}, status=400)
    
    # Check expiry date
    if coupon.expiry_date and coupon.expiry_date < timezone.now():
        return Response({'valid': False, 'message': 'This coupon has expired'}, status=400)
    
    # Check minimum spend
    if coupon.min_spend and cart_total < coupon.min_spend:
        return Response({
            'valid': False, 
            'message': f'Minimum spend of ฿{coupon.min_spend:,.0f} required'
        }, status=400)
    
    # Calculate discount
    if coupon.type == 'percentage':
        discount = cart_total * ((coupon.value or 0) / 100)
    else:
        discount = coupon.value or 0
    
    return Response({
        'valid': True,
        'coupon': {
            'id': coupon.id,
            'code': coupon.code,
            'type': coupon.type,
            'value': coupon.value,
            'min_spend': coupon.min_spend
        },
        'discount': round(discount, 2)
    })

@api_view(['POST'])
@permission_classes([AllowAny])
def create_payment_intent(request):
    # Mocking stripe intent for migration sake
    return Response({'clientSecret': f"pi_mock_{uuid.uuid4()}_secret_{uuid.uuid4()}"})

class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.all()
    permission_classes = [IsAdminWritePublicRead]
    serializer_class = ProductSerializer
    lookup_field = 'id'

    def perform_create(self, serializer):
        instance = serializer.save()
        create_audit_log(
            self.request,
            'products.created',
            describe_product_change(instance, 'created'),
        )

    def perform_update(self, serializer):
        instance = serializer.save()
        create_audit_log(
            self.request,
            'products.updated',
            describe_product_change(instance, 'updated'),
        )

    def perform_destroy(self, instance):
        details = describe_product_change(instance, 'deleted')
        instance.delete()
        create_audit_log(
            self.request,
            'products.deleted',
            details,
        )

    def get_queryset(self):
        from .models import FlashSale
        from django.db.models import Subquery, OuterRef
        
        # Optimize flashSalePrice retrieval by annotating it in the queryset
        flash_sales = FlashSale.objects.filter(
            product=OuterRef('pk'),
            is_active=True
        ).order_by('-start_time')
        
        return Product.objects.all().annotate(
            annotated_flash_price=Subquery(flash_sales.values('discount_price')[:10])
        ).prefetch_related('variants', 'images')

class OrderViewSet(viewsets.ModelViewSet):
    queryset = Order.objects.all()
    serializer_class = OrderSerializer
    permission_classes = [AllowAny]
    lookup_field = 'id'
    MUTABLE_ORDER_FIELDS = {'status', 'trackingNumber'}
    VALID_ORDER_STATUSES = {'Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'}
    ALLOWED_STATUS_TRANSITIONS = {
        'Pending': {'Processing', 'Shipped', 'Delivered', 'Cancelled'},
        'Processing': {'Shipped', 'Delivered', 'Cancelled'},
        'Shipped': {'Delivered', 'Cancelled'},
        'Delivered': set(),
        'Cancelled': set(),
    }

    def get_queryset(self):
        queryset = (
            Order.objects
            .select_related('customer', 'shift')
            .prefetch_related('items', 'items__product', 'items__variant')
            .all()
        )

        if self.action == 'list':
            if is_staff_or_admin_user(self.request.user):
                return queryset
            if getattr(self.request.user, 'is_authenticated', False):
                return queryset.filter(customer=self.request.user)
            return queryset.none()

        return queryset

    def list(self, request, *args, **kwargs):
        if not getattr(request.user, 'is_authenticated', False):
            return Response({'detail': 'Authentication credentials were not provided.'}, status=status.HTTP_401_UNAUTHORIZED)
        return super().list(request, *args, **kwargs)

    def retrieve(self, request, *args, **kwargs):
        order = self.get_object()
        if is_staff_or_admin_user(request.user):
            return Response(self.get_serializer(order).data)

        if getattr(request.user, 'is_authenticated', False) and order.customer_id == request.user.id:
            return Response(self.get_serializer(order).data)

        access_token = (request.query_params.get('access_token') or '').strip()
        if access_token and access_token == order.tracking_access_token:
            return Response(build_public_order_payload(order))

        return Response(
            {'detail': 'A valid tracking access token is required for public order tracking.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    def update(self, request, *args, **kwargs):
        if not is_staff_or_admin_user(request.user):
            return Response({'detail': 'Staff or admin access required.'}, status=status.HTTP_403_FORBIDDEN)
        return self._apply_order_updates(request)

    def partial_update(self, request, *args, **kwargs):
        if not is_staff_or_admin_user(request.user):
            return Response({'detail': 'Staff or admin access required.'}, status=status.HTTP_403_FORBIDDEN)
        return self._apply_order_updates(request)

    def destroy(self, request, *args, **kwargs):
        if not is_staff_or_admin_user(request.user):
            return Response({'detail': 'Staff or admin access required.'}, status=status.HTTP_403_FORBIDDEN)
        from django.db import transaction

        order = self.get_object()
        with transaction.atomic():
            if order.status != 'Cancelled':
                self._restore_order_effects(order)

            details = describe_order_change(order, 'deleted')
            order.delete()
            create_audit_log(request, 'orders.deleted', details)

        return Response(status=status.HTTP_204_NO_CONTENT)

    def _apply_order_updates(self, request):
        order = self.get_object()
        raw_updates = request.data if isinstance(request.data, dict) else {}
        incoming_keys = set(raw_updates.keys())
        provided_mutable_keys = incoming_keys & self.MUTABLE_ORDER_FIELDS
        unexpected_keys = incoming_keys - self.MUTABLE_ORDER_FIELDS

        if unexpected_keys:
            unexpected_list = ', '.join(sorted(unexpected_keys))
            raise ValidationError({
                'detail': f'Only status and trackingNumber can be updated for orders. Unexpected fields: {unexpected_list}.'
            })

        if not provided_mutable_keys:
            raise ValidationError({
                'detail': 'Only status and trackingNumber can be updated for orders.'
            })

        update_fields = []
        change_messages = []

        if 'status' in provided_mutable_keys:
            next_status = raw_updates.get('status')
            if not isinstance(next_status, str) or not next_status.strip():
                raise ValidationError({'status': 'Order status is required.'})
            next_status = next_status.strip()
            if next_status not in self.VALID_ORDER_STATUSES:
                raise ValidationError({'status': 'Invalid order status.'})
            if order.status != next_status:
                allowed_targets = self.ALLOWED_STATUS_TRANSITIONS.get(order.status or '', set())
                if next_status not in allowed_targets:
                    raise ValidationError({
                        'status': f'Cannot change order status from {order.status or "Unknown"} to {next_status}.'
                    })
                if next_status == 'Cancelled' and order.status != 'Cancelled':
                    self._restore_order_effects(order)
                previous_status = order.status
                order.status = next_status
                update_fields.append('status')
                change_messages.append(
                    f'status: {previous_status or "Unknown"} -> {next_status}'
                )

        if 'trackingNumber' in provided_mutable_keys:
            tracking_number = raw_updates.get('trackingNumber')
            if tracking_number is None:
                tracking_number = ''
            if not isinstance(tracking_number, str):
                raise ValidationError({'trackingNumber': 'Tracking number must be a string.'})
            tracking_number = tracking_number.strip()
            normalized_tracking = tracking_number or None
            if order.trackingNumber != normalized_tracking:
                previous_tracking = order.trackingNumber or 'None'
                order.trackingNumber = normalized_tracking
                update_fields.append('trackingNumber')
                change_messages.append(
                    f'trackingNumber: {previous_tracking} -> {normalized_tracking or "None"}'
                )

        if update_fields:
            order.save(update_fields=update_fields)
            details = f'{describe_order_change(order, "updated")} ({", ".join(change_messages)})'
            create_audit_log(request, 'orders.updated', details)

        return Response(self.get_serializer(order).data)

    def _restore_order_effects(self, order):
        restorable_items = list(
            order.items.select_related('product', 'variant').prefetch_related('assigned_serials')
        )
        for order_item in restorable_items:
            if order_item.product_id:
                order_item.product.stock = int(order_item.product.stock or 0) + int(order_item.quantity or 0)
                order_item.product.save(update_fields=['stock'])
            if order_item.variant_id:
                order_item.variant.stock = int(order_item.variant.stock or 0) + int(order_item.quantity or 0)
                order_item.variant.save(update_fields=['stock'])

            assigned_serials = list(order_item.assigned_serials.all())
            for serial in assigned_serials:
                serial.status = 'Available'
                serial.order_item = None
                serial.save(update_fields=['status', 'order_item'])

        if order.customer_id and int(order.points_redeemed or 0) > 0:
            order.customer.points = int(order.customer.points or 0) + int(order.points_redeemed or 0)
            order.customer.save(update_fields=['points'])

        if order.couponCode:
            coupon = Coupon.objects.filter(code=order.couponCode).first()
            if coupon and int(coupon.usage_count or 0) > 0:
                coupon.usage_count = int(coupon.usage_count or 0) - 1
                coupon.save(update_fields=['usage_count'])

    def create(self, request, *args, **kwargs):
        from django.db import transaction

        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        customer_id = data.get('customer_id') or data.get('customerId')
        shift_id = data.get('shift_id') or data.get('shiftId')
        order_id = data.get('id') or f"ORD-{uuid.uuid4().hex[:8].upper()}"
        customer = None

        if getattr(request.user, 'is_authenticated', False):
            if is_staff_or_admin_user(request.user):
                if customer_id and customer_id != 'guest':
                    customer = User.objects.filter(id=customer_id).first()
            else:
                if customer_id and customer_id not in {request.user.id, 'guest'}:
                    raise PermissionDenied('Customers can only place orders for themselves.')
                customer = request.user
        elif customer_id and customer_id != 'guest':
            raise ValidationError({'customer_id': 'Guest checkout cannot set a registered customer id.'})

        shift = None
        if shift_id:
            shift = Shift.objects.filter(id=shift_id).first()
            if not shift:
                raise ValidationError({'shift_id': f'Shift {shift_id} does not exist.'})

        with transaction.atomic():
            prepared_items, _subtotal = prepare_order_items_or_raise(request.data.get('items', []))
            pricing = build_order_pricing_or_raise(data, prepared_items, customer)
            delivery_method = data.get('deliveryMethod') or 'shipping'
            payment_method = data.get('paymentMethod')
            normalized_payment_method = (payment_method or '').strip().lower()
            cash_tendered = None
            change_due = None

            if normalized_payment_method == 'cash':
                raw_cash_tendered = data.get('cashTendered')
                if raw_cash_tendered in {None, ''}:
                    raise ValidationError({'cashTendered': 'Cash tendered is required for cash payments.'})
                try:
                    cash_tendered = round(float(raw_cash_tendered), 2)
                except (TypeError, ValueError):
                    raise ValidationError({'cashTendered': 'Cash tendered must be a number.'})
                if cash_tendered < pricing['total']:
                    raise ValidationError({'cashTendered': 'Cash tendered must be greater than or equal to the order total.'})
                change_due = round(max(0.0, cash_tendered - pricing['total']), 2)

            order = Order.objects.create(
                id=order_id,
                customer=customer,
                customer_name=data.get('customer_name') or data.get('customer') or (customer.name if customer else None),
                total=pricing['total'],
                status=data.get('status', 'Pending'),
                paymentMethod=payment_method,
                deliveryMethod=delivery_method,
                phone=data.get('phone'),
                email=data.get('email'),
                note=data.get('note'),
                shippingAddress=data.get('shippingAddress'),
                discount=pricing['discount'],
                cash_tendered=cash_tendered,
                change_due=change_due,
                couponCode=pricing['coupon'].code if pricing['coupon'] else None,
                points_redeemed=pricing['pointsRedeemed'],
                shift=shift
            )

            for prepared_item in prepared_items:
                order_item = OrderItem.objects.create(
                    order=order,
                    product=prepared_item['product'],
                    name=prepared_item['name'],
                    price=prepared_item['price'],
                    cost_price=prepared_item['cost_price'],
                    quantity=prepared_item['quantity'],
                    selectedColor=prepared_item['selectedColor'],
                    selectedSize=prepared_item['selectedSize'],
                    variant=prepared_item['variant'],
                )

                if prepared_item['product'].requires_serial:
                    provided_serials = prepared_item['serialNumbers']
                    if len(provided_serials) < prepared_item['quantity']:
                        raise ValidationError({
                            'items': f'Serial numbers are required for product {prepared_item["product"].name or prepared_item["product"].id}.'
                        })

                    for serial_number in provided_serials[:prepared_item['quantity']]:
                        serial_queryset = SerialNumber.objects.filter(
                            number=serial_number,
                            product=prepared_item['product'],
                            status='Available'
                        )
                        if prepared_item['variant'] is not None:
                            serial_queryset = serial_queryset.filter(variant=prepared_item['variant'])
                        serial_obj = serial_queryset.first()
                        if not serial_obj:
                            raise ValidationError({'items': f'Serial number {serial_number} is unavailable.'})
                        serial_obj.status = 'Sold'
                        serial_obj.order_item = order_item
                        serial_obj.save()

                prepared_item['product'].stock = int(prepared_item['product'].stock or 0) - prepared_item['quantity']
                prepared_item['product'].save(update_fields=['stock'])

                if prepared_item['variant'] is not None:
                    prepared_item['variant'].stock = int(prepared_item['variant'].stock or 0) - prepared_item['quantity']
                    prepared_item['variant'].save(update_fields=['stock'])

            if pricing['coupon']:
                pricing['coupon'].usage_count = int(pricing['coupon'].usage_count or 0) + 1
                pricing['coupon'].save(update_fields=['usage_count'])

            if customer and pricing['pointsRedeemed']:
                customer.points = int(customer.points or 0) - pricing['pointsRedeemed']
                customer.save(update_fields=['points'])

        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)

@api_view(['POST'])
@permission_classes([AllowAny])
def login_view(request):
    email = request.data.get('email')
    password = request.data.get('password')
    user = User.objects.filter(email=email).first()
    if not user:
        return Response({'success': False, 'message': 'Invalid credentials'}, status=401)
    
    auth_user = authenticate(username=user.username, password=password)
    if auth_user:
        refresh = RefreshToken.for_user(auth_user)
        return Response({
            'success': True,
            'token': str(refresh.access_token),
            'user': UserSerializer(auth_user).data
        })
    return Response({'success': False, 'message': 'Invalid credentials'}, status=401)

@api_view(['POST'])
@permission_classes([AllowAny])
def register_view(request):
    data = request.data
    email = data.get('email')
    requested_role = data.get('role')

    role, error_response = resolve_requested_role(requested_role, request.user)
    if error_response:
        return error_response

    if User.objects.filter(email=email).exists():
        return Response({'success': False, 'message': 'Email already exists'}, status=400)
    
    user = User.objects.create_user(
        id=str(uuid.uuid4()),
        username=email,
        email=email,
        password=data.get('password'),
        name=data.get('name'),
        phone=data.get('phone'),
        role=role
    )
    ensure_staff_detail(user, data)
    refresh = RefreshToken.for_user(user)
    return Response({
        'success': True,
        'token': str(refresh.access_token),
        'user': UserSerializer(user).data
    })


from rest_framework import viewsets, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from django.db.models import Sum, Count, Max
from .models import (
    Product, Order, User, Category, FlashSale, Setting, KnowledgeBase, Coupon,
    Batch, RawMaterial, Shift, StaffDetail, SerialNumber
)
from .serializers import (
    ProductSerializer, OrderSerializer, UserSerializer,
    CategorySerializer, FlashSaleSerializer, SettingSerializer, KnowledgeBaseSerializer,
    BatchSerializer, RawMaterialSerializer, ShiftSerializer, StaffDetailSerializer,
    SerialNumberSerializer
)
import uuid
from django.utils import timezone

class BatchViewSet(viewsets.ModelViewSet):
    queryset = Batch.objects.all()
    serializer_class = BatchSerializer
    permission_classes = [AllowAny]
    lookup_field = 'id'

class RawMaterialViewSet(viewsets.ModelViewSet):
    queryset = RawMaterial.objects.all()
    serializer_class = RawMaterialSerializer
    permission_classes = [AllowAny]
    lookup_field = 'id'

class StaffDetailViewSet(viewsets.ModelViewSet):
    queryset = StaffDetail.objects.select_related('user').all()
    serializer_class = StaffDetailSerializer
    permission_classes = [AllowAny]
    lookup_field = 'user_id'

    def list(self, request, *args, **kwargs):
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
        import uuid
        data = request.data
        email = data.get('email', f"staff_{uuid.uuid4().hex[:6]}@example.com")
        
        # 1. Create User
        user = User.objects.create_user(
            id=str(uuid.uuid4()),
            username=email,
            email=email,
            password=data.get('password', '123456'),
            name=data.get('name'),
            phone=data.get('phone'),
            role=data.get('role', 'staff')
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
        
        return Response({'success': True, 'id': user.id}, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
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
        user.role = data.get('role', user.role)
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
        
        return Response({'success': True})
        
    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        user = instance.user
        instance.delete()
        user.delete() # Cascade
        return Response(status=status.HTTP_204_NO_CONTENT)

class ShiftViewSet(viewsets.ModelViewSet):
    queryset = Shift.objects.all()
    serializer_class = ShiftSerializer
    permission_classes = [AllowAny]
    lookup_field = 'id'

@api_view(['GET'])
@permission_classes([AllowAny])
def current_shift(request):
    shift = Shift.objects.filter(status='Open').order_by('-start_time').first()
    if shift:
        return Response(ShiftSerializer(shift).data)
    return Response(None)

@api_view(['POST'])
@permission_classes([AllowAny])
def open_shift(request):
    # Close any existing open shift
    Shift.objects.filter(status='Open').update(status='Closed', end_time=timezone.now())

    # Use the authenticated user's ID if available
    shift_user = request.user if request.user.is_authenticated else None
    if not shift_user:
        user_id = request.data.get('userId')
        if user_id:
            shift_user = User.objects.filter(id=user_id).first()

    shift = Shift.objects.create(
        id=f"SH-{uuid.uuid4().hex[:8]}",
        user=shift_user,
        start_time=timezone.now(),
        starting_cash=request.data.get('starting_cash') or request.data.get('startingCash') or 0,
        status='Open'
    )
    return Response({'success': True, 'shift': ShiftSerializer(shift).data})

@api_view(['POST'])
@permission_classes([AllowAny])
def close_shift(request):
    from django.db.models import Sum
    shift = Shift.objects.filter(status='Open').order_by('-start_time').first()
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

@api_view(['GET'])
@permission_classes([IsAuthenticated])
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

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def current_user_view(request):
    return Response({
        'success': True,
        'user': UserSerializer(request.user).data
    })

@api_view(['GET'])
@permission_classes([AllowAny])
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
    permission_classes = [AllowAny]
    lookup_field = 'id'

class FlashSaleViewSet(viewsets.ModelViewSet):
    queryset = FlashSale.objects.all()
    serializer_class = FlashSaleSerializer
    permission_classes = [AllowAny]
    lookup_field = 'id'

class SettingViewSet(viewsets.ModelViewSet):
    queryset = Setting.objects.all()
    serializer_class = SettingSerializer
    permission_classes = [AllowAny]
    lookup_field = 'key'

class KnowledgeBaseViewSet(viewsets.ModelViewSet):
    queryset = KnowledgeBase.objects.all()
    serializer_class = KnowledgeBaseSerializer
    permission_classes = [AllowAny]
    lookup_field = 'id'

class SerialNumberViewSet(viewsets.ModelViewSet):
    queryset = SerialNumber.objects.all()
    serializer_class = SerialNumberSerializer
    permission_classes = [AllowAny]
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
    cart_total = float(request.data.get('cartTotal', 0))
    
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
    permission_classes = [AllowAny]
    serializer_class = ProductSerializer
    lookup_field = 'id'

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

    def create(self, request, *args, **kwargs):
        from .models import OrderItem, Product, ProductVariant, Shift, User
        import uuid
        from django.utils import timezone
        from django.db import transaction
        
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        
        # Ensure correct key names
        customer_id = data.get('customer_id') or data.get('customerId')
        customer = None
        if customer_id and customer_id != 'guest':
            customer = User.objects.filter(id=customer_id).first()

        shift_id = data.get('shift_id') or data.get('shiftId')
        shift = None
        if shift_id:
            shift = Shift.objects.filter(id=shift_id).first()

        order_id = data.get('id') or f"ORD-{uuid.uuid4().hex[:8].upper()}"
        
        with transaction.atomic():
             order = Order.objects.create(
                 id=order_id,
                 customer=customer,
                 customer_name=data.get('customer_name') or data.get('customer'),
                 total=data.get('total', 0),
                 status=data.get('status', 'Pending'),
                 paymentMethod=data.get('paymentMethod'),
                 deliveryMethod=data.get('deliveryMethod'),
                 phone=data.get('phone'),
                 email=data.get('email'),
                 note=data.get('note'),
                 shippingAddress=data.get('shippingAddress'),
                 discount=data.get('discount', 0),
                 couponCode=data.get('couponCode'),
                 points_redeemed=data.get('points_redeemed') or data.get('pointsToRedeem') or 0,
                 shift=shift
             )
             items_data = request.data.get('items', [])
             for item in items_data:
                 prod_id = item.get('id') or item.get('product_id')
                 qty = int(item.get('quantity', 1))
                 var_id = item.get('variantId') or item.get('variant_id')
                 
                 # 1. Create OrderItem
                 order_item = OrderItem.objects.create(
                     order=order,
                     product_id=prod_id,
                     name=item.get('name', ''),
                     price=float(item.get('price', 0) or 0),
                     cost_price=float(item.get('cost_price', 0) or 0),
                     quantity=qty,
                     selectedColor=item.get('selectedColor', ''),
                     selectedSize=item.get('selectedSize', ''),
                     variant_id=var_id
                 )

                 # 2. Logic for Serial Numbers
                 if prod_id:
                     try:
                         product = Product.objects.select_for_update().get(id=prod_id)
                         
                         # Handle Serial Numbers if required
                         if product.requires_serial:
                             provided_serials = item.get('serialNumbers', [])
                             if len(provided_serials) < qty:
                                 # In a real app we might raise an error, for now we log it or handle it gracefully
                                 pass
                             
                             for s_num in provided_serials:
                                 serial_obj = SerialNumber.objects.filter(
                                     number=s_num, 
                                     product=product, 
                                     status='Available'
                                 ).first()
                                 
                                 if serial_obj:
                                     serial_obj.status = 'Sold'
                                     serial_obj.order_item = order_item
                                     serial_obj.save()

                         # Deduct stock (general stock)
                         if product.stock is not None:
                             product.stock = max(0, product.stock - qty)
                             product.save(update_fields=['stock'])
                         
                         if var_id:
                             try:
                                 variant = ProductVariant.objects.select_for_update().get(id=var_id)
                                 variant.stock = max(0, variant.stock - qty)
                                 variant.save(update_fields=['stock'])
                             except ProductVariant.DoesNotExist:
                                 pass
                     except Product.DoesNotExist:
                         pass
                         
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
    if User.objects.filter(email=email).exists():
        return Response({'success': False, 'message': 'Email already exists'}, status=400)
    
    user = User.objects.create_user(
        id=str(uuid.uuid4()),
        username=email,
        email=email,
        password=data.get('password'),
        name=data.get('name'),
        phone=data.get('phone'),
        role='customer'
    )
    refresh = RefreshToken.for_user(user)
    return Response({
        'success': True,
        'token': str(refresh.access_token),
        'user': UserSerializer(user).data
    })

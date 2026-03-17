import { Product, Order, Integration, UserProfile, Batch, RawMaterial, Coupon, DeliveryZone, TranslationAudit } from './types';

export const mockBatches: Batch[] = [
  { id: 'B-001', productId: '1', batchNumber: 'LOT-20231001', quantity: 20, productionDate: '2023-10-01', expiryDate: '2024-10-01', status: 'active' },
  { id: 'B-002', productId: '4', batchNumber: 'LOT-20230915', quantity: 50, productionDate: '2023-09-15', expiryDate: '2024-03-15', status: 'low-stock' },
  { id: 'B-003', productId: '6', batchNumber: 'LOT-20230820', quantity: 100, productionDate: '2023-08-20', expiryDate: '2023-11-20', status: 'expired' },
];

export const mockRawMaterials: RawMaterial[] = [
  { id: 'RM-001', name: 'Coffee Beans', stock: 50, unit: 'kg', minStock: 10 },
  { id: 'RM-002', name: 'Milk', stock: 5, unit: 'L', minStock: 20 },
  { id: 'RM-003', name: 'Sugar', stock: 100, unit: 'kg', minStock: 15 },
];

export const mockCoupons: Coupon[] = [
  { id: 'CP-001', code: 'WELCOME10', discountType: 'percentage', discountValue: 10, minPurchase: 500, expiryDate: '2024-12-31', usageLimit: 100, usedCount: 45, status: 'Active' },
  { id: 'CP-002', code: 'SAVE100', discountType: 'fixed', discountValue: 100, minPurchase: 1000, expiryDate: '2023-12-31', usageLimit: 50, usedCount: 12, status: 'Expired' },
];

export const mockDeliveryZones: DeliveryZone[] = [
  { id: 'DZ-001', name: 'Bangkok Inner', fee: 50, minOrder: 0, status: 'Active' },
  { id: 'DZ-002', name: 'Bangkok Outer', fee: 80, minOrder: 500, status: 'Active' },
  { id: 'DZ-003', name: 'Upcountry', fee: 150, minOrder: 1000, status: 'Active' },
];

export const mockTranslations: TranslationAudit[] = [
  { key: 'nav_home', translations: { en: 'Home', th: 'หน้าแรก', lo: 'ໜ້າທຳອິດ' }, isComplete: true, missingLanguages: [] },
  { key: 'btn_add_to_cart', translations: { en: 'Add to Cart', th: 'เพิ่มลงรถเข็น' }, isComplete: false, missingLanguages: ['lo'] },
  { key: 'order_status_pending', translations: { en: 'Pending', th: 'รอดำเนินการ', lo: 'ລໍຖ້າດຳເນີນການ' }, isComplete: true, missingLanguages: [] },
];

export const mockProducts: Product[] = [
  { 
    id: '1', 
    name: 'Wireless Noise-Cancelling Headphones Pro', 
    price: 8990, 
    category: 'Electronics', 
    brand: 'Sony',
    image: 'https://picsum.photos/seed/headphone/800/800', 
    stock: 45,
    colors: ['Black', 'Silver', 'Midnight Blue'],
    rating: 4.8,
    reviewsCount: 124,
    description: 'หูฟังตัดเสียงรบกวนระดับพรีเมียม แบตเตอรี่ใช้งานได้ยาวนาน 30 ชั่วโมง พร้อมระบบเสียง Hi-Res Audio เหมาะสำหรับการเดินทางและการทำงานในออฟฟิศ',
    reviews: [
      { id: 'r1', user: 'สมชาย', rating: 5, comment: 'ตัดเสียงรบกวนได้ดีมาก คุ้มราคาครับ', date: '2023-10-20' },
      { id: 'r2', user: 'วิไลวรรณ', rating: 4, comment: 'เสียงดี แต่ใส่นานๆ แล้วแอบเจ็บหูเล็กน้อย', date: '2023-10-18' }
    ]
  },
  { 
    id: '2', 
    name: 'Ergonomic Office Chair', 
    price: 4500, 
    category: 'Furniture', 
    brand: 'ErgoFit',
    image: 'https://picsum.photos/seed/chair/800/800', 
    stock: 12,
    colors: ['Black', 'Grey'],
    rating: 4.5,
    reviewsCount: 89,
    description: 'เก้าอี้ทำงานเพื่อสุขภาพ ปรับระดับได้ 4 ทิศทาง รองรับสรีระแผ่นหลัง ลดอาการออฟฟิศซินโดรม'
  },
  { 
    id: '3', 
    name: 'Mechanical Keyboard (Blue Switch)', 
    price: 2190, 
    category: 'Electronics', 
    brand: 'Keychron',
    image: 'https://picsum.photos/seed/keyboard/800/800', 
    stock: 0,
    colors: ['White/Grey'],
    rating: 4.9,
    reviewsCount: 256,
    description: 'คีย์บอร์ดไร้สาย พิมพ์สนุก เสียงคลิกชัดเจน รองรับ Mac และ Windows'
  },
  { 
    id: '4', 
    name: 'Minimalist Ceramic Coffee Mug', 
    price: 350, 
    category: 'Home', 
    brand: 'Muji',
    image: 'https://picsum.photos/seed/mug/800/800', 
    stock: 120,
    colors: ['White', 'Beige', 'Matte Black'],
    rating: 4.2,
    reviewsCount: 45,
    description: 'แก้วกาแฟเซรามิกสไตล์มินิมอล ทนความร้อนสูง เข้าไมโครเวฟได้'
  },
  { 
    id: '5', 
    name: 'Smart Fitness Watch Series 5', 
    price: 5900, 
    category: 'Electronics', 
    brand: 'Garmin',
    image: 'https://picsum.photos/seed/watch/800/800', 
    stock: 34,
    colors: ['Black', 'Rose Gold'],
    sizes: ['40mm', '44mm'],
    rating: 4.7,
    reviewsCount: 312,
    description: 'นาฬิกาอัจฉริยะสำหรับคนรักสุขภาพ วัดอัตราการเต้นหัวใจ ออกซิเจนในเลือด และติดตามการนอนหลับ'
  },
  { 
    id: '6', 
    name: 'Organic Cotton T-Shirt', 
    price: 790, 
    category: 'Apparel', 
    brand: 'Uniqlo',
    image: 'https://picsum.photos/seed/tshirt/800/800', 
    stock: 200,
    colors: ['White', 'Black', 'Navy', 'Olive'],
    sizes: ['S', 'M', 'L', 'XL'],
    rating: 4.6,
    reviewsCount: 512,
    description: 'เสื้อยืดผ้าฝ้ายออร์แกนิก 100% สวมใส่สบาย ระบายอากาศได้ดีเยี่ยม เหมาะกับอากาศประเทศไทย'
  },
];

export const mockUserProfile: UserProfile = {
  name: 'สมชาย ใจดี',
  email: 'somchai.j@example.com',
  phone: '081-234-5678',
  points: 1250,
  addresses: [
    {
      id: 'addr-1',
      firstName: 'สมชาย',
      lastName: 'ใจดี',
      address: '123/45 ซอยสุขุมวิท 101 ถนนสุขุมวิท',
      apartment: 'บ้าน',
      city: 'เขตพระโขนง',
      state: 'กรุงเทพมหานคร',
      zipCode: '10260',
      country: 'Thailand',
      isDefaultShipping: true,
      isDefaultBilling: true
    },
    {
      id: 'addr-2',
      firstName: 'สมชาย',
      lastName: 'ใจดี',
      address: '99 อาคารออฟฟิศทาวเวอร์ ชั้น 15 ถนนสีลม',
      apartment: 'ที่ทำงาน',
      city: 'เขตบางรัก',
      state: 'กรุงเทพมหานคร',
      zipCode: '10500',
      country: 'Thailand'
    }
  ]
};

export const mockCustomers: import('./types').Customer[] = [
  { id: 'C001', name: 'สมชาย ใจดี', email: 'somchai.j@example.com', phone: '081-234-5678', totalSpent: 15490, ordersCount: 5, lastOrderDate: '2023-10-26', segment: 'VIP' },
  { id: 'C002', name: 'วิภาดา รักเรียน', email: 'wipada.r@example.com', phone: '089-987-6543', totalSpent: 4500, ordersCount: 1, lastOrderDate: '2023-10-26', segment: 'New' },
  { id: 'C003', name: 'ณัฐพล คนเก่ง', email: 'nattapol.k@example.com', phone: '086-555-4444', totalSpent: 2540, ordersCount: 2, lastOrderDate: '2023-10-25', segment: 'Regular' },
  { id: 'C004', name: 'สิริมา มาดี', email: 'sirima.m@example.com', phone: '090-111-2222', totalSpent: 5900, ordersCount: 1, lastOrderDate: '2023-10-27', segment: 'New' },
  { id: 'C005', name: 'John Doe', email: 'john.doe@example.com', phone: '099-888-7777', totalSpent: 0, ordersCount: 0, lastOrderDate: '-', segment: 'Risk' },
];

export const mockWarehouses: import('./types').Warehouse[] = [
  { id: 'WH-BKK', name: 'คลังสินค้าหลัก (บางนา)', location: 'Bangkok', stock: { '1': 30, '2': 5, '3': 0, '4': 100, '5': 20, '6': 150 } },
  { id: 'WH-CNX', name: 'สาขาเชียงใหม่', location: 'Chiang Mai', stock: { '1': 15, '2': 7, '3': 0, '4': 20, '5': 14, '6': 50 } },
];

export const mockOrders: Order[] = [
  { 
    id: 'ORD-001', 
    customer: 'สมชาย ใจดี', 
    date: '2023-10-25', 
    total: 8990, 
    status: 'Delivered',
    trackingNumber: 'TH1234567890',
    items: [{ ...mockProducts[0], quantity: 1 }],
    paymentMethod: 'Credit Card',
    shippingAddress: '123/45 ซอยสุขุมวิท 101 ถนนสุขุมวิท แขวงบางจาก เขตพระโขนง กรุงเทพมหานคร 10260',
    deliveryMethod: 'shipping',
    phone: '081-234-5678',
    email: 'somchai.j@example.com'
  },
  { 
    id: 'ORD-002', 
    customer: 'สมชาย ใจดี', 
    date: '2023-10-26', 
    total: 4500, 
    status: 'Shipped',
    trackingNumber: 'TH0987654321',
    items: [{ ...mockProducts[1], quantity: 1 }],
    paymentMethod: 'PromptPay',
    shippingAddress: '99 อาคารออฟฟิศทาวเวอร์ ชั้น 15 ถนนสีลม แขวงสีลม เขตบางรัก กรุงเทพมหานคร 10500',
    deliveryMethod: 'shipping',
    phone: '081-234-5678',
    email: 'somchai.j@example.com'
  },
  { 
    id: 'ORD-003', 
    customer: 'ณัฐพล คนเก่ง', 
    date: '2023-10-26', 
    total: 2540, 
    status: 'Processing',
    paymentMethod: 'BCELOne',
    shippingAddress: '55/5 หมู่ 5 ต.บางพลี อ.บางพลี จ.สมุทรปราการ 10540',
    deliveryMethod: 'shipping',
    phone: '086-555-4444',
    email: 'nattapol.k@example.com'
  },
  { 
    id: 'ORD-004', 
    customer: 'สิริมา มาดี', 
    date: '2023-10-27', 
    total: 5900, 
    status: 'Pending',
    paymentMethod: 'Cash',
    shippingAddress: '888 ถ.พหลโยธิน แขวงสามเสนใน เขตพญาไท กรุงเทพมหานคร 10400',
    deliveryMethod: 'shipping',
    phone: '090-111-2222',
    email: 'sirima.m@example.com'
  },
  { 
    id: 'ORD-005', 
    customer: 'วิภาดา รักเรียน', 
    date: '2023-10-28', 
    total: 350, 
    status: 'Pending',
    paymentMethod: 'BCELOne',
    shippingAddress: 'รับสินค้าที่ร้าน (Store Pickup)',
    deliveryMethod: 'pickup',
    phone: '089-987-6543',
    email: 'wipada.r@example.com',
    items: [{ ...mockProducts[3], quantity: 1 }]
  },
];

export const salesData = [
  { name: 'Mon', sales: 12000 },
  { name: 'Tue', sales: 19000 },
  { name: 'Wed', sales: 15000 },
  { name: 'Thu', sales: 22000 },
  { name: 'Fri', sales: 28000 },
  { name: 'Sat', sales: 35000 },
  { name: 'Sun', sales: 42000 },
];

export const mockIntegrations: Integration[] = [
  // Payment Gateways
  { 
    id: 'PAY-001', 
    name: 'Omise Payment', 
    provider: 'Omise',
    type: 'Payment', 
    status: 'Connected', 
    icon: 'CreditCard',
    description: 'ระบบรับชำระเงินออนไลน์ยอดนิยม รองรับบัตรเครดิตและ Internet Banking',
    features: ['Credit/Debit Card', 'PromptPay QR', 'TrueMoney Wallet', 'Installments (ผ่อนชำระ)']
  },
  { 
    id: 'PAY-002', 
    name: 'Stripe', 
    provider: 'Stripe',
    type: 'Payment', 
    status: 'Disconnected', 
    icon: 'CreditCard',
    description: 'Global payment gateway รองรับสกุลเงินทั่วโลก',
    features: ['Credit Card', 'Alipay', 'Apple Pay', 'Google Pay']
  },
  { 
    id: 'PAY-003', 
    name: '2C2P', 
    provider: '2C2P',
    type: 'Payment', 
    status: 'Disconnected', 
    icon: 'CreditCard',
    description: 'ผู้นำด้านระบบชำระเงินในเอเชียตะวันออกเฉียงใต้',
    features: ['Credit Card', 'Counter Service', '123 Service']
  },

  // Logistics
  { 
    id: 'LOG-001', 
    name: 'Kerry Express API', 
    provider: 'Kerry Express',
    type: 'Logistics', 
    status: 'Connected', 
    icon: 'Truck',
    description: 'คำนวณค่าส่งตามน้ำหนักจริงและออกเลข Tracking อัตโนมัติ',
    features: ['Auto Booking', 'Real-time Tracking', 'COD (เก็บเงินปลายทาง)', 'Label Printing']
  },
  { 
    id: 'LOG-002', 
    name: 'Flash Express', 
    provider: 'Flash Express',
    type: 'Logistics', 
    status: 'Connected', 
    icon: 'Truck',
    description: 'บริการรับส่งพัสดุด่วนทั่วไทย พร้อมบริการ 365 วัน',
    features: ['Door-to-Door Pickup', 'Sunday Delivery', 'Speed Service']
  },
  { 
    id: 'LOG-003', 
    name: 'Thai Post (EMS)', 
    provider: 'Thailand Post',
    type: 'Logistics', 
    status: 'Maintenance', 
    icon: 'Truck',
    description: 'บริการไปรษณีย์ด่วนพิเศษ EMS World',
    features: ['Domestic EMS', 'International Shipping']
  },

  // Marketing
  { 
    id: 'MKT-001', 
    name: 'Facebook Pixel & CAPI', 
    provider: 'Meta',
    type: 'Marketing', 
    status: 'Connected', 
    icon: 'Megaphone',
    description: 'ติดตามพฤติกรรมลูกค้าและทำ Retargeting Ads',
    features: ['Pageview', 'AddToCart', 'Purchase Event', 'Server-side API']
  },
  { 
    id: 'MKT-002', 
    name: 'Google Analytics 4', 
    provider: 'Google',
    type: 'Marketing', 
    status: 'Connected', 
    icon: 'Activity',
    description: 'วิเคราะห์ข้อมูลผู้ใช้งานเว็บไซต์เชิงลึก',
    features: ['E-commerce Tracking', 'User Journey', 'Real-time Report']
  },

  // ERP / Accounting
  { 
    id: 'ERP-001', 
    name: 'PEAK Account', 
    provider: 'PEAK',
    type: 'ERP', 
    status: 'Connected', 
    icon: 'Database',
    description: 'โปรแกรมบัญชีออนไลน์ เชื่อมต่อ API เพื่อออกใบกำกับภาษี',
    features: ['Auto E-Tax Invoice', 'Expense Recording', 'Withholding Tax']
  },
  { 
    id: 'ERP-002', 
    name: 'SAP Business One', 
    provider: 'SAP',
    type: 'ERP', 
    status: 'Disconnected', 
    icon: 'Database',
    description: 'ระบบ ERP ระดับองค์กร สำหรับจัดการทรัพยากรทั้งหมด',
    features: ['Inventory Sync', 'Financial Accounting', 'Purchasing']
  },
];

export interface Settings {
  storeName: string;
  storeEmail: string;
  storeAddress: string;
  currency: string;
  timezone: string;
  taxRate: number;
  language: string;
  theme: 'light' | 'dark';
  enableGuestCheckout: boolean;
  requirePhoneVerification: boolean;
  pointsPerCurrency: number;
  enableStripe: boolean;
  enablePayPal: boolean;
  enableCOD: boolean;
  flatRateShipping: number;
  freeShippingThreshold: number;
  orderConfirmationEmail: boolean;
  shippingUpdatesEmail: boolean;
  smsNotifications: boolean;
  require2FAForAdmins: boolean;
  sessionTimeout: number;
  stockAlertThreshold: number;
  // OPO Settings
  opoHandle?: string;
  opoBio?: string;
  opoKeywords?: string[];
  facebookUrl?: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  youtubeUrl?: string;
  linkedinUrl?: string;
  aboutMeUrl?: string;
}

export interface Review {
  id: string;
  user: string;
  rating: number;
  comment: string;
  date: string;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  name: string; // e.g. "Size", "Color"
  value: string; // e.g. "XL", "Red"
  price_modifier: number;
  stock: number;
  sku?: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  url: string;
  alt_text?: string;
  is_primary: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parent_id?: string | null;
  description?: string;
  image?: string;
  children?: Category[]; // For tree structure
}

export interface Product {
  id: string;
  name: string;
  price: number;
  cost_price?: number;
  category: string;
  category_id?: string;
  image: string;
  stock: number;
  brand?: string;
  colors?: string[];
  sizes?: string[];
  rating?: number;
  reviewsCount?: number;
  description?: string;
  reviews?: Review[];
  sku?: string;
  barcode?: string;
  spicinessLevel?: number; // 0-5
  featured?: boolean;
  flashSalePrice?: number | null;
  slug?: string;
  variants?: ProductVariant[];
  images?: ProductImage[];
  requires_serial?: boolean;
  metaTitle?: string;
  metaDescription?: string;
  keywords?: string[];
}

export interface Batch {
  id: string;
  productId: string;
  batchNumber: string;
  quantity: number;
  productionDate: string;
  expiryDate: string;
  status: 'active' | 'expired' | 'low-stock';
}

export interface RawMaterial {
  id: string;
  name: string;
  stock: number;
  unit: string;
  minStock: number;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minPurchase: number;
  expiryDate: string;
  usageLimit: number;
  usedCount: number;
  status: 'Active' | 'Expired' | 'Disabled';
}

export interface DeliveryZone {
  id: string;
  name: string;
  fee: number;
  minOrder: number;
  status: 'Active' | 'Inactive';
}

export interface KnowledgeBaseEntry {
  id: string;
  title: string;
  content: string;
  category: string;
}

export interface TranslationAudit {
  key: string;
  translations: Record<string, string>; // langCode -> translation
  isComplete: boolean;
  missingLanguages: string[];
}

export interface CartItem extends Product {
  quantity: number;
  selectedColor?: string;
  selectedSize?: string;
  variantId?: string;
  serialNumbers?: string[];
}

export interface OrderItem {
  id: string;
  product?: string;
  productId?: string;
  name: string;
  image?: string;
  category?: string;
  price: number;
  quantity: number;
  selectedColor?: string;
  selectedSize?: string;
  variant?: string;
  variantId?: string;
  variantLabel?: string;
}

export interface Order {
  id: string;
  customer: string;
  customer_name?: string;
  date: string;
  total: number;
  status: 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
  trackingNumber?: string;
  tracking_access_token?: string;
  trackingAccessRequired?: boolean;
  items?: OrderItem[];
  paymentMethod?: string;
  shippingAddress?: string;
  billingAddress?: string;
  deliveryMethod?: 'shipping' | 'pickup';
  phone?: string;
  email?: string;
  note?: string;
  discount?: number;
  couponCode?: string;
  points_redeemed?: number;
}

export interface CheckoutSuccessPayload {
  orderId: string;
  trackingAccessToken?: string | null;
}

export interface Integration {
  id: string;
  name: string;
  provider: string;
  type: 'Payment' | 'Logistics' | 'Marketing' | 'ERP';
  status: 'Connected' | 'Disconnected' | 'Error' | 'Maintenance';
  icon: string;
  description: string;
  features: string[];
}

export interface Address {
  id: string;
  firstName?: string;
  lastName: string;
  address: string;
  apartment?: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  isDefaultShipping?: boolean;
  isDefaultBilling?: boolean;
}

export interface UserProfile {
  id?: string;
  name: string;
  email: string;
  phone: string;
  points: number;
  addresses: Address[];
  wishlist?: string[];
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  totalSpent: number;
  ordersCount: number;
  lastOrderDate: string;
  segment: 'VIP' | 'Regular' | 'New' | 'Risk';
  points?: number;
  notes?: string;
  tags?: string[];
}

export interface Warehouse {
  id: string;
  name: string;
  location: string;
  stock: Record<string, number>; // productId -> quantity
}

export interface Shift {
  id: string;
  user_id: string;
  userName?: string;
  start_time: string;
  end_time?: string;
  starting_cash: number;
  ending_cash?: number;
  actual_cash?: number;
  status: 'Open' | 'Closed';
  notes?: string;
}

export interface Staff {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string;
  salary: number;
  join_date: string;
  status: 'Active' | 'Inactive' | 'On Leave';
  position: string;
  department: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  details: string;
  timestamp: string;
  ip_address?: string;
  user?: string | null;
  userName?: string;
}

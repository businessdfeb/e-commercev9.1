import React, { useState, useEffect } from 'react';
import { Package, Heart, MapPin, Gift, Truck, CheckCircle2, Plus } from 'lucide-react';
import { Address, Order, UserProfile } from '../../types';
import { useProducts } from '../ProductContext';
import { fetchJsonWithCache } from '../../utils/apiCache';
import { invalidateCurrentUserProfile } from '../../utils/sessionUser';

const emptyAddressForm = {
  id: '',
  firstName: '',
  lastName: '',
  address: '',
  apartment: '',
  city: '',
  state: '',
  zipCode: '',
  country: 'TH',
  isDefaultShipping: false,
  isDefaultBilling: false,
};

const orderStatusMeta: Record<Order['status'], { badgeClass: string; label: string }> = {
  Pending: { badgeClass: 'bg-amber-100 text-amber-800', label: 'รอการยืนยัน' },
  Processing: { badgeClass: 'bg-blue-100 text-blue-800', label: 'กำลังเตรียมจัดส่ง' },
  Shipped: { badgeClass: 'bg-purple-100 text-purple-800', label: 'อยู่ระหว่างจัดส่ง' },
  Delivered: { badgeClass: 'bg-green-100 text-green-800', label: 'จัดส่งสำเร็จ' },
  Cancelled: { badgeClass: 'bg-rose-100 text-rose-800', label: 'ยกเลิกคำสั่งซื้อ' },
};

const trackingSteps: Array<{
  key: 'Pending' | 'Processing' | 'Shipped' | 'Delivered';
  label: string;
  description: string;
}> = [
  { key: 'Pending', label: 'รับคำสั่งซื้อแล้ว', description: 'ระบบได้รับคำสั่งซื้อและกำลังรอตรวจสอบ' },
  { key: 'Processing', label: 'กำลังจัดเตรียมสินค้า', description: 'สินค้ากำลังถูกจัดแพ็กและเตรียมส่ง' },
  { key: 'Shipped', label: 'อยู่ระหว่างการจัดส่ง', description: 'พัสดุถูกส่งต่อให้ผู้ให้บริการขนส่งแล้ว' },
  { key: 'Delivered', label: 'จัดส่งสำเร็จ', description: 'คำสั่งซื้อถูกส่งถึงผู้รับเรียบร้อยแล้ว' },
];

export function AccountView({ user, onUserChange }: { user: UserProfile & any, onUserChange?: (user: any) => void }) {
  const { products } = useProducts();
  const [activeTab, setActiveTab] = useState('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersError, setOrdersError] = useState('');
  const [profileError, setProfileError] = useState('');
  const [profilePic, setProfilePic] = useState<string | null>(user?.profilePic || null);
  const [isAddressFormOpen, setIsAddressFormOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addressForm, setAddressForm] = useState(emptyAddressForm);

  useEffect(() => {
    if (user?.id) {
      fetchOrders();
    }
  }, [user?.id]);

  const fetchOrders = async () => {
    try {
      setOrdersError('');
      const token = localStorage.getItem('prostore_token');
      const payload = await fetchJsonWithCache<any>('/api/orders?scope=mine', {
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      const rows = Array.isArray(payload) ? payload : payload?.results;
      setOrders(Array.isArray(rows) ? rows : []);
    } catch (error) {
      console.error('Error fetching orders:', error);
      setOrders([]);
      setOrdersError('Unable to load your order history right now.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfilePic(reader.result as string);
        // In a real app, you would upload this to a server
      };
      reader.readAsDataURL(file);
    }
  };

  const saveProfile = async (payload: Record<string, unknown>) => {
    const token = localStorage.getItem('prostore_token');
    const res = await fetch('/api/me', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      throw new Error('Failed to update profile');
    }
    const responsePayload = await res.json();
    invalidateCurrentUserProfile();
    onUserChange?.(responsePayload.user);
    setProfileError('');
    return responsePayload.user;
  };

  const handleRemoveWishlistItem = async (productId: string) => {
    try {
      const nextWishlist = (user.wishlist || []).filter((id: string) => id !== productId);
      await saveProfile({ wishlist: nextWishlist });
    } catch (error) {
      console.error('Error updating wishlist:', error);
      setProfileError('Unable to update wishlist right now.');
    }
  };

  const openAddAddressForm = () => {
    setEditingAddressId(null);
    setAddressForm({
      ...emptyAddressForm,
      isDefaultShipping: (user.addresses || []).length === 0,
      isDefaultBilling: (user.addresses || []).length === 0,
    });
    setIsAddressFormOpen(true);
  };

  const openEditAddressForm = (addressId: string) => {
    const currentAddress = (user.addresses || []).find((entry: Address) => entry.id === addressId);
    if (!currentAddress) return;
    setEditingAddressId(addressId);
    setAddressForm({
      id: currentAddress.id,
      firstName: currentAddress.firstName || '',
      lastName: currentAddress.lastName || '',
      address: currentAddress.address || '',
      apartment: currentAddress.apartment || '',
      city: currentAddress.city || '',
      state: currentAddress.state || '',
      zipCode: currentAddress.zipCode || '',
      country: currentAddress.country || 'TH',
      isDefaultShipping: Boolean(currentAddress.isDefaultShipping),
      isDefaultBilling: Boolean(currentAddress.isDefaultBilling),
    });
    setIsAddressFormOpen(true);
  };

  const handleDeleteAddress = async (addressId: string) => {
    const nextAddresses = (user.addresses || []).filter((entry: Address) => entry.id !== addressId);
    try {
      await saveProfile({ addresses: nextAddresses });
    } catch (error) {
      console.error('Error deleting address:', error);
      setProfileError('Unable to delete address right now.');
    }
  };

  const handleAddressFormChange = (field: keyof typeof addressForm, value: string | boolean) => {
    setAddressForm(prev => ({ ...prev, [field]: value }));
  };

  const handleAddressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!addressForm.lastName.trim() || !addressForm.address.trim() || !addressForm.city.trim() || !addressForm.state.trim() || !addressForm.country.trim()) {
      setProfileError('Please complete the required address fields.');
      return;
    }

    const draftAddress: Address = {
      id: editingAddressId || `temp-${Date.now()}`,
      firstName: addressForm.firstName.trim(),
      lastName: addressForm.lastName.trim(),
      address: addressForm.address.trim(),
      apartment: addressForm.apartment.trim(),
      city: addressForm.city.trim(),
      state: addressForm.state.trim(),
      zipCode: addressForm.zipCode.trim(),
      country: addressForm.country.trim(),
      isDefaultShipping: addressForm.isDefaultShipping,
      isDefaultBilling: addressForm.isDefaultBilling,
    };

    let nextAddresses = editingAddressId
      ? (user.addresses || []).map((entry: Address) => entry.id === editingAddressId ? draftAddress : entry)
      : [...(user.addresses || []), draftAddress];

    if (draftAddress.isDefaultShipping) {
      nextAddresses = nextAddresses.map((entry: Address) => ({
        ...entry,
        isDefaultShipping: entry.id === draftAddress.id,
      }));
    }

    if (draftAddress.isDefaultBilling) {
      nextAddresses = nextAddresses.map((entry: Address) => ({
        ...entry,
        isDefaultBilling: entry.id === draftAddress.id,
      }));
    }

    try {
      await saveProfile({ addresses: nextAddresses });
      setIsAddressFormOpen(false);
      setEditingAddressId(null);
      setAddressForm(emptyAddressForm);
    } catch (error) {
      console.error('Error saving address:', error);
      setProfileError('Unable to save address right now.');
    }
  };

  const formatOrderDate = (value?: string) => {
    if (!value) return '-';
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return value;
    }
    return parsed.toLocaleString('th-TH');
  };

  const getOrderStatusMeta = (status?: Order['status']) =>
    (status && orderStatusMeta[status]) || orderStatusMeta.Pending;

  const getOrderItemDisplay = (item: any) => {
    const relatedProduct = products.find((product) =>
      product.id === item.productId || product.id === item.product || product.id === item.id
    );
    return {
      name: item.name || relatedProduct?.name || 'Product',
      image: item.image || relatedProduct?.image || '',
    };
  };

  const getTrackingStepState = (status: Order['status'], stepKey: 'Pending' | 'Processing' | 'Shipped' | 'Delivered') => {
    if (status === 'Cancelled') {
      return 'cancelled';
    }

    const statusOrder = ['Pending', 'Processing', 'Shipped', 'Delivered'];
    return statusOrder.indexOf(stepKey) <= statusOrder.indexOf(status) ? 'complete' : 'upcoming';
  };

  if (!user) return <div>Please login</div>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Sidebar Profile */}
        <div className="lg:col-span-1">
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 text-center">
            <div className="relative w-24 h-24 mx-auto mb-4 group">
              {profilePic ? (
                <img src={profilePic} alt="Profile" className="w-24 h-24 rounded-full object-cover border-4 border-indigo-50" />
              ) : (
                <div className="w-24 h-24 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-600 text-3xl font-bold border-4 border-indigo-50">
                  {user.name.charAt(0)}
                </div>
              )}
              <label className="absolute inset-0 flex items-center justify-center bg-black/50 text-white rounded-full opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
                <span className="text-xs font-medium">Upload</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
              </label>
            </div>
            <h2 className="text-xl font-bold text-gray-900">{user.name}</h2>
            <p className="text-sm text-gray-500 mb-6">{user.email}</p>
            
            <div className="bg-gradient-to-r from-amber-100 to-orange-100 p-4 rounded-2xl mb-6 flex items-center justify-between text-left">
              <div>
                <p className="text-xs text-amber-800 font-medium uppercase tracking-wider">Pro Points</p>
                <p className="text-2xl font-extrabold text-amber-600">{(user.points || 0).toLocaleString()}</p>
              </div>
              <Gift className="w-8 h-8 text-amber-500 opacity-50" />
            </div>

            <nav className="space-y-2 text-left">
              <button onClick={() => setActiveTab('orders')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${activeTab === 'orders' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-600 hover:bg-gray-50'}`}>
                <Package className="w-5 h-5" /> ประวัติการสั่งซื้อ
              </button>
              <button onClick={() => setActiveTab('wishlist')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${activeTab === 'wishlist' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-600 hover:bg-gray-50'}`}>
                <Heart className="w-5 h-5" /> รายการที่ชอบ
              </button>
              <button onClick={() => setActiveTab('address')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${activeTab === 'address' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-600 hover:bg-gray-50'}`}>
                <MapPin className="w-5 h-5" /> ที่อยู่จัดส่ง
              </button>
            </nav>
          </div>
        </div>

        {/* Main Content */}
        <div className="lg:col-span-3">
          {profileError && (
            <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-medium text-rose-700">
              {profileError}
            </div>
          )}
          {activeTab === 'wishlist' && (
            <div className="bg-white p-6 sm:p-8 rounded-3xl shadow-sm border border-gray-100">
              <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <Heart className="w-6 h-6 text-rose-500" /> รายการที่ชอบ
              </h2>
              {user.wishlist && user.wishlist.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {/* We would typically fetch the full product details for the wishlist items here. 
                      Use live catalog data when available. */}
                  {user.wishlist.map((productId: string) => {
                    const product = products.find(p => p.id === productId);
                    if (!product) return null;
                    return (
                      <div key={productId} className="bg-white rounded border border-slate-200 overflow-hidden hover:shadow-lg transition-all duration-300 flex flex-col">
                        <div className="relative aspect-square overflow-hidden bg-slate-100">
                          <img src={product.image} alt={product.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        </div>
                        <div className="p-4 flex flex-col flex-1">
                          <h3 className="text-slate-900 font-medium text-sm leading-snug mb-2 line-clamp-2">{product.name}</h3>
                          <div className="mt-auto pt-3 border-t border-slate-50 flex justify-between items-center">
                            <span className="text-base font-bold text-slate-900 font-mono">฿{product.price.toLocaleString()}</span>
                            <button className="text-rose-500 hover:text-rose-600 p-2" onClick={() => void handleRemoveWishlistItem(productId)}>
                              <Heart className="w-5 h-5 fill-current" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Heart className="w-16 h-16 text-gray-200 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900">ยังไม่มีรายการที่ชอบ</h3>
                  <p className="text-gray-500 mt-1">กดหัวใจที่สินค้าเพื่อบันทึกไว้ดูภายหลัง</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="bg-white p-6 sm:p-8 rounded-3xl shadow-sm border border-gray-100">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">ประวัติการสั่งซื้อ & ติดตามพัสดุ</h2>
              {ordersError && (
                <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-medium text-rose-700">
                  {ordersError}
                </div>
              )}
              <div className="space-y-6">
                {orders.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">ยังไม่มีประวัติการสั่งซื้อ</p>
                ) : (
                  orders.map((order) => (
                    <div key={order.id} className="border border-gray-100 rounded-2xl p-6 hover:shadow-md transition-shadow">
                      <div className="flex flex-wrap justify-between items-start gap-4 mb-4 pb-4 border-b border-gray-50">
                        <div>
                          <p className="text-sm text-gray-500">หมายเลขคำสั่งซื้อ</p>
                          <p className="font-bold text-gray-900">{order.id}</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-500">วันที่สั่งซื้อ</p>
                          <p className="font-medium text-gray-900">{formatOrderDate(order.date)}</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-500">ยอดรวม</p>
                          <p className="font-bold text-indigo-600">฿{order.total.toLocaleString()}</p>
                        </div>
                        <div className="text-right">
                          <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${getOrderStatusMeta(order.status).badgeClass}`}>
                            {getOrderStatusMeta(order.status).label}
                          </span>
                        </div>
                      </div>

                      {order.items && (
                        <div className="flex gap-4 mb-6 overflow-x-auto pb-2">
                          {order.items.map((item, idx) => {
                            const displayItem = getOrderItemDisplay(item);

                            return (
                            <div key={`${item.id || displayItem.name}-${item.variantId || item.selectedColor || item.selectedSize || 'default'}-${idx}`} className="relative shrink-0">
                              <span className="absolute -top-2 -left-2 bg-gray-900 text-white text-xs w-6 h-6 flex items-center justify-center rounded-full border-2 border-white shadow-sm z-10">
                                {idx + 1}
                              </span>
                              {displayItem.image ? (
                                <img src={displayItem.image} className="w-16 h-16 rounded-lg object-cover bg-gray-100 border border-gray-200" title={displayItem.name} referrerPolicy="no-referrer" />
                              ) : (
                                <div title={displayItem.name} className="w-16 h-16 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-400">
                                  <Package className="w-5 h-5" />
                                </div>
                              )}
                            </div>
                          )})}
                        </div>
                      )}

                      {order.trackingNumber && (
                        <div className="bg-gray-50 rounded-xl p-4">
                          <div className="flex items-center justify-between mb-4">
                            <div className="text-sm font-medium text-gray-900 flex flex-col gap-1">
                              <div className="flex items-center gap-2">
                                <Truck className="w-4 h-4 text-indigo-600"/> 
                                <span className="text-xs text-gray-500">Tracking:</span> {order.trackingNumber}
                              </div>
                              <div className="flex items-center gap-2">
                                <Package className="w-4 h-4 text-indigo-600"/> 
                                <span className="text-xs text-gray-500">Order ID:</span> {order.id}
                              </div>
                            </div>
                            <span className="text-xs text-gray-500">{order.deliveryMethod === 'pickup' ? 'รับที่ร้าน' : 'จัดส่งถึงที่อยู่'}</span>
                          </div>
                          <div className="relative">
                            <div className="absolute top-2.5 left-2.5 w-0.5 h-full bg-gray-200 -z-10"></div>
                            <div className="space-y-4">
                              {trackingSteps.map((step) => {
                                const state = getTrackingStepState(order.status, step.key);
                                const isComplete = state === 'complete';
                                const isCancelled = state === 'cancelled';

                                return (
                                  <div key={step.key} className="flex gap-3">
                                    <div className={`w-5 h-5 rounded-full flex items-center justify-center mt-0.5 ${
                                      isCancelled
                                        ? 'bg-gray-300'
                                        : isComplete
                                          ? 'bg-indigo-500'
                                          : 'bg-gray-300'
                                    }`}>
                                      {isComplete ? (
                                        <CheckCircle2 className="w-3 h-3 text-white" />
                                      ) : (
                                        <div className="w-2 h-2 bg-white rounded-full"></div>
                                      )}
                                    </div>
                                    <div>
                                      <p className={`text-sm font-medium ${
                                        isCancelled
                                          ? 'text-gray-400'
                                          : isComplete
                                            ? 'text-gray-900'
                                            : 'text-gray-400'
                                      }`}>
                                        {step.label}
                                      </p>
                                      <p className="text-xs text-gray-500">{step.description}</p>
                                    </div>
                                  </div>
                                );
                              })}
                              {order.status === 'Cancelled' && (
                                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                                  คำสั่งซื้อนี้ถูกยกเลิกแล้ว
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                    )}
                  </div>
                ))
              )}
              </div>
            </div>
          )}

          {activeTab === 'address' && (
            <div className="bg-white p-6 sm:p-8 rounded-3xl shadow-sm border border-gray-100">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-gray-900">ที่อยู่จัดส่ง</h2>
                <button onClick={openAddAddressForm} className="text-sm font-medium text-indigo-600 bg-indigo-50 px-4 py-2 rounded-lg hover:bg-indigo-100 transition-colors flex items-center gap-1">
                  <Plus className="w-4 h-4" /> เพิ่มที่อยู่ใหม่
                </button>
              </div>
              {isAddressFormOpen && (
                <form onSubmit={handleAddressSubmit} className="mb-6 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-slate-900">
                      {editingAddressId ? 'แก้ไขที่อยู่' : 'เพิ่มที่อยู่ใหม่'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddressFormOpen(false);
                        setEditingAddressId(null);
                        setAddressForm(emptyAddressForm);
                      }}
                      className="text-sm text-slate-500 hover:text-slate-700"
                    >
                      ยกเลิก
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1">First Name</label>
                      <input value={addressForm.firstName} onChange={(e) => handleAddressFormChange('firstName', e.target.value)} className="w-full rounded-lg border border-slate-300 p-2.5 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1">Last Name</label>
                      <input value={addressForm.lastName} onChange={(e) => handleAddressFormChange('lastName', e.target.value)} className="w-full rounded-lg border border-slate-300 p-2.5 text-sm" required />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1">Address</label>
                    <input value={addressForm.address} onChange={(e) => handleAddressFormChange('address', e.target.value)} className="w-full rounded-lg border border-slate-300 p-2.5 text-sm" required />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1">Apartment</label>
                    <input value={addressForm.apartment} onChange={(e) => handleAddressFormChange('apartment', e.target.value)} className="w-full rounded-lg border border-slate-300 p-2.5 text-sm" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1">City</label>
                      <input value={addressForm.city} onChange={(e) => handleAddressFormChange('city', e.target.value)} className="w-full rounded-lg border border-slate-300 p-2.5 text-sm" required />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1">State</label>
                      <input value={addressForm.state} onChange={(e) => handleAddressFormChange('state', e.target.value)} className="w-full rounded-lg border border-slate-300 p-2.5 text-sm" required />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1">ZIP</label>
                      <input value={addressForm.zipCode} onChange={(e) => handleAddressFormChange('zipCode', e.target.value)} className="w-full rounded-lg border border-slate-300 p-2.5 text-sm" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1">Country</label>
                    <select value={addressForm.country} onChange={(e) => handleAddressFormChange('country', e.target.value)} className="w-full rounded-lg border border-slate-300 p-2.5 text-sm">
                      <option value="TH">Thailand</option>
                      <option value="LA">Laos</option>
                      <option value="VN">Vietnam</option>
                      <option value="SG">Singapore</option>
                      <option value="US">United States</option>
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-4">
                    <label className="flex items-center gap-2 text-sm text-slate-700">
                      <input type="checkbox" checked={addressForm.isDefaultShipping} onChange={(e) => handleAddressFormChange('isDefaultShipping', e.target.checked)} className="rounded text-indigo-600" />
                      Default shipping
                    </label>
                    <label className="flex items-center gap-2 text-sm text-slate-700">
                      <input type="checkbox" checked={addressForm.isDefaultBilling} onChange={(e) => handleAddressFormChange('isDefaultBilling', e.target.checked)} className="rounded text-indigo-600" />
                      Default billing
                    </label>
                  </div>
                  <div className="flex justify-end">
                    <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700">
                      {editingAddressId ? 'บันทึกการแก้ไข' : 'บันทึกที่อยู่'}
                    </button>
                  </div>
                </form>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {user.addresses?.map((addr: any, idx: number) => (
                  <div key={addr.id || idx} className="border border-gray-200 rounded-2xl p-5 relative group hover:border-indigo-600 transition-colors cursor-pointer">
                    {addr.isDefaultShipping && <span className="absolute -top-2.5 left-4 bg-indigo-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">ค่าเริ่มต้นจัดส่ง</span>}
                    {addr.isDefaultBilling && <span className="absolute -top-2.5 right-4 bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">ค่าเริ่มต้นใบกำกับภาษี</span>}
                    
                    <div className="flex items-center gap-2 mb-2">
                      <MapPin className="w-5 h-5 text-gray-400 group-hover:text-indigo-600 transition-colors" />
                      <span className="font-bold text-sm text-slate-900">{addr.firstName} {addr.lastName}</span>
                    </div>
                    
                    <p className="text-sm text-gray-600 leading-relaxed">
                      {addr.address} {addr.apartment && `(${addr.apartment})`}<br/>
                      {addr.city}, {addr.state} {addr.zipCode}<br/>
                      {addr.country}
                    </p>
                    <div className="mt-4 flex gap-3 text-xs font-medium text-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button className="hover:underline" onClick={() => openEditAddressForm(addr.id)}>แก้ไข</button>
                      <button className="hover:underline text-red-500" onClick={() => void handleDeleteAddress(addr.id)}>ลบ</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

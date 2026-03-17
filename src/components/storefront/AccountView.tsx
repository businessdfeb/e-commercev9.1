import React, { useState, useEffect } from 'react';
import { Package, Heart, MapPin, Gift, Truck, CheckCircle2, Plus } from 'lucide-react';
import { Order } from '../../types';
import { mockProducts, mockOrders } from '../../mockData';

export function AccountView({ user }: { user: any }) {
  const [activeTab, setActiveTab] = useState('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [profilePic, setProfilePic] = useState<string | null>(user?.profilePic || null);

  useEffect(() => {
    if (user) {
      fetchOrders();
    }
  }, [user]);

  const fetchOrders = async () => {
    try {
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/orders', {
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (!res.ok) {
        throw new Error('Failed to fetch orders');
      }
      const data = await res.json();
      // Filter orders for this user (by ID or Name)
      const userOrders = data.filter((o: any) => o.customer_id === user.id || o.customer === user.name);
      setOrders(userOrders);
    } catch (error) {
      console.error('Error fetching orders:', error);
      setOrders(mockOrders.filter(o => o.customer === user?.name));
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
          {activeTab === 'wishlist' && (
            <div className="bg-white p-6 sm:p-8 rounded-3xl shadow-sm border border-gray-100">
              <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <Heart className="w-6 h-6 text-rose-500" /> รายการที่ชอบ
              </h2>
              {user.wishlist && user.wishlist.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {/* We would typically fetch the full product details for the wishlist items here. 
                      For now, we'll just show a placeholder or mock data if available. */}
                  {user.wishlist.map((productId: string) => {
                    const product = mockProducts.find(p => p.id === productId);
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
                            <button className="text-rose-500 hover:text-rose-600 p-2">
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
                          <p className="font-medium text-gray-900">{order.date}</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-500">ยอดรวม</p>
                          <p className="font-bold text-indigo-600">฿{order.total.toLocaleString()}</p>
                        </div>
                        <div className="text-right">
                          <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${
                            order.status === 'Delivered' ? 'bg-green-100 text-green-800' : 
                            order.status === 'Shipped' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                          }`}>
                            {order.status === 'Delivered' ? 'จัดส่งสำเร็จ' : order.status === 'Shipped' ? 'อยู่ระหว่างจัดส่ง' : 'กำลังเตรียมจัดส่ง'}
                          </span>
                        </div>
                      </div>

                      {order.items && (
                        <div className="flex gap-4 mb-6 overflow-x-auto pb-2">
                          {order.items.map((item, idx) => (
                            <div key={idx} className="relative shrink-0">
                              <span className="absolute -top-2 -left-2 bg-gray-900 text-white text-xs w-6 h-6 flex items-center justify-center rounded-full border-2 border-white shadow-sm z-10">
                                {idx + 1}
                              </span>
                              <img src={item.image} className="w-16 h-16 rounded-lg object-cover bg-gray-100 border border-gray-200" title={item.name} referrerPolicy="no-referrer" />
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Tracking Timeline (Mock) */}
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
                            <button className="text-xs text-indigo-600 font-medium hover:underline">ดูรายละเอียด</button>
                          </div>
                          <div className="relative">
                            <div className="absolute top-2.5 left-2.5 w-0.5 h-full bg-gray-200 -z-10"></div>
                            <div className="space-y-4">
                              <div className="flex gap-3">
                                <div className={`w-5 h-5 rounded-full flex items-center justify-center mt-0.5 ${order.status === 'Delivered' ? 'bg-green-500' : 'bg-gray-300'}`}>
                                <CheckCircle2 className="w-3 h-3 text-white" />
                              </div>
                              <div>
                                <p className={`text-sm font-medium ${order.status === 'Delivered' ? 'text-gray-900' : 'text-gray-400'}`}>พัสดุจัดส่งสำเร็จ</p>
                              </div>
                            </div>
                            <div className="flex gap-3">
                              <div className="w-5 h-5 rounded-full bg-indigo-500 flex items-center justify-center mt-0.5">
                                <div className="w-2 h-2 bg-white rounded-full"></div>
                              </div>
                              <div>
                                <p className="text-sm font-medium text-gray-900">พัสดุอยู่ระหว่างการจัดส่ง (ศูนย์กระจายสินค้า)</p>
                                <p className="text-xs text-gray-500">26 ต.ค. 2023, 08:30 น.</p>
                              </div>
                            </div>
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
                <button className="text-sm font-medium text-indigo-600 bg-indigo-50 px-4 py-2 rounded-lg hover:bg-indigo-100 transition-colors flex items-center gap-1">
                  <Plus className="w-4 h-4" /> เพิ่มที่อยู่ใหม่
                </button>
              </div>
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
                      <button className="hover:underline">แก้ไข</button>
                      <button className="hover:underline text-red-500">ลบ</button>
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

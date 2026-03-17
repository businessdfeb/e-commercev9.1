import React, { useState } from 'react';
import { ArrowLeft, Package, Truck, CheckCircle, Clock } from 'lucide-react';
import { getOrderAccessToken } from '../../utils/orderAccess';

export function TrackOrderView({ onBack, initialOrderId }: { onBack: () => void, initialOrderId?: string }) {
  const [orderId, setOrderId] = useState(initialOrderId || '');
  const [trackingCode, setTrackingCode] = useState('');
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderId.trim()) return;

    setLoading(true);
    setError('');
    setOrder(null);

    try {
      const accessToken = trackingCode.trim() || getOrderAccessToken(orderId);
      const query = accessToken ? `?access_token=${encodeURIComponent(accessToken)}` : '';
      const res = await fetch(`/api/orders/${orderId}${query}`);
      if (res.ok) {
        const data = await res.json();
        setOrder(data);
      } else if (res.status === 403) {
        setError('ໃສ່ tracking access code ໃຫ້ຖືກ ຫຼືໃຊ້ browser ເດີມທີ່ເຄີຍສັ່ງຊື້');
      } else if (res.status === 404) {
        setError('ไม่พบคำสั่งซื้อนี้ กรุณาตรวจสอบหมายเลขแล้วลองใหม่อีกครั้ง');
      } else {
        setError('ไม่สามารถโหลดข้อมูลคำสั่งซื้อได้ในขณะนี้');
      }
    } catch (err) {
      console.error('Error tracking order:', err);
      setError('ไม่สามารถเชื่อมต่อระบบติดตามคำสั่งซื้อได้ในขณะนี้');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <button onClick={onBack} className="flex items-center text-sm text-gray-500 hover:text-indigo-600 mb-8 transition-colors">
        <ArrowLeft className="w-4 h-4 mr-1" /> กลับหน้าแรก
      </button>

      <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
        <div className="bg-indigo-600 p-8 text-white text-center">
          <Truck className="w-16 h-16 mx-auto mb-4 opacity-80" />
          <h1 className="text-3xl font-black mb-2">ติดตามสถานะคำสั่งซื้อ</h1>
          <p className="text-indigo-200">กรอกหมายเลขคำสั่งซื้อเพื่อตรวจสอบสถานะการจัดส่ง</p>
        </div>

        <div className="p-8">
          <form onSubmit={handleTrack} className="space-y-4 mb-8">
            <div className="flex gap-4">
              <input
                type="text"
                placeholder="หมายเลขคำสั่งซื้อ (เช่น ORD-001)"
                className="flex-1 px-6 py-4 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-600 focus:border-transparent outline-none transition-all text-lg"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
              />
              <button
                type="submit"
                disabled={loading || !orderId.trim()}
                className="bg-indigo-600 text-white px-8 py-4 rounded-xl font-bold hover:bg-indigo-700 transition-colors disabled:opacity-50"
              >
                {loading ? 'กำลังค้นหา...' : 'ติดตาม'}
              </button>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700">
                Tracking access code สำหรับ guest
              </label>
              <input
                type="text"
                placeholder="ใส่ access code หากติดตามจากอุปกรณ์อื่น"
                className="w-full px-5 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-600 focus:border-transparent outline-none transition-all font-mono"
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
              />
              <p className="text-xs text-gray-500">
                ถ้าเปิดจาก browser เดิม ระบบจะพยายามใช้ code ที่บันทึกไว้ให้อัตโนมัติ
              </p>
            </div>
          </form>

          {error && (
            <div className="mb-8 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-medium text-rose-700">
              {error}
            </div>
          )}

          {order && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center justify-between mb-8 pb-8 border-b border-gray-100">
                <div>
                  <p className="text-sm text-gray-500 mb-1">คำสั่งซื้อ</p>
                  <p className="text-xl font-bold text-gray-900">{order.id}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-500 mb-1">วันที่สั่งซื้อ</p>
                  <p className="text-gray-900 font-medium">{new Date(order.date).toLocaleDateString('th-TH')}</p>
                </div>
              </div>

              <div className="relative">
                <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gray-100"></div>

                <div className="space-y-8 relative">
                  <div className={`flex gap-6 ${order.status !== 'Pending' ? 'opacity-100' : 'opacity-50'}`}>
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center z-10 ${order.status !== 'Pending' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' : 'bg-gray-200 text-gray-500'}`}>
                      <Package className="w-5 h-5" />
                    </div>
                    <div className="pt-3">
                      <h4 className="font-bold text-gray-900 text-lg">รับคำสั่งซื้อแล้ว</h4>
                      <p className="text-gray-500 text-sm">เราได้รับคำสั่งซื้อของคุณและกำลังดำเนินการ</p>
                    </div>
                  </div>

                  <div className={`flex gap-6 ${order.status === 'Processing' || order.status === 'Shipped' || order.status === 'Delivered' ? 'opacity-100' : 'opacity-50'}`}>
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center z-10 ${order.status === 'Processing' || order.status === 'Shipped' || order.status === 'Delivered' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' : 'bg-gray-200 text-gray-500'}`}>
                      <Clock className="w-5 h-5" />
                    </div>
                    <div className="pt-3">
                      <h4 className="font-bold text-gray-900 text-lg">กำลังจัดเตรียมสินค้า</h4>
                      <p className="text-gray-500 text-sm">สินค้ากำลังถูกบรรจุและเตรียมจัดส่ง</p>
                    </div>
                  </div>

                  <div className={`flex gap-6 ${order.status === 'Shipped' || order.status === 'Delivered' ? 'opacity-100' : 'opacity-50'}`}>
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center z-10 ${order.status === 'Shipped' || order.status === 'Delivered' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' : 'bg-gray-200 text-gray-500'}`}>
                      <Truck className="w-5 h-5" />
                    </div>
                    <div className="pt-3">
                      <h4 className="font-bold text-gray-900 text-lg">อยู่ระหว่างการจัดส่ง</h4>
                      <p className="text-gray-500 text-sm">พัสดุถูกส่งมอบให้บริษัทขนส่งแล้ว</p>
                    </div>
                  </div>

                  <div className={`flex gap-6 ${order.status === 'Delivered' ? 'opacity-100' : 'opacity-50'}`}>
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center z-10 ${order.status === 'Delivered' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-200' : 'bg-gray-200 text-gray-500'}`}>
                      <CheckCircle className="w-5 h-5" />
                    </div>
                    <div className="pt-3">
                      <h4 className="font-bold text-gray-900 text-lg">จัดส่งสำเร็จ</h4>
                      <p className="text-gray-500 text-sm">พัสดุถูกจัดส่งถึงมือผู้รับเรียบร้อยแล้ว</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

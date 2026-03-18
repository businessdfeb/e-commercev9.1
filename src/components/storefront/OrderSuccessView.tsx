import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Package, ArrowRight, Printer, Download, ShieldCheck, Truck, QrCode, X } from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { getOrderAccessToken } from '../../utils/orderAccess';

export function OrderSuccessView({ orderId, trackingAccessToken, onGoHome, onGoAccount, onTrackOrder, isLoggedIn }: { orderId: string, trackingAccessToken?: string | null, onGoHome: () => void, onGoAccount: () => void, onTrackOrder: () => void, isLoggedIn: boolean }) {
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showReceipt, setShowReceipt] = useState(false);

  useEffect(() => {
    const fetchOrder = async () => {
      if (!orderId) {
        setError('ไม่พบหมายเลขคำสั่งซื้อ');
        setLoading(false);
        return;
      }

      try {
        const token = localStorage.getItem('prostore_token');
        const publicAccessToken = trackingAccessToken || getOrderAccessToken(orderId);
        const query = !token && publicAccessToken
          ? `?access_token=${encodeURIComponent(publicAccessToken)}`
          : '';
        const res = await fetch(`/api/orders/${orderId}${query}`, {
          headers: {
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          }
        });
        if (res.ok) {
          const data = await res.json();
          setOrder(data);
          setError('');
        } else if (res.status === 404) {
          setError('ไม่พบข้อมูลคำสั่งซื้อนี้');
        } else {
          setError('ไม่สามารถโหลดรายละเอียดคำสั่งซื้อได้ในขณะนี้');
        }
      } catch (err) {
        console.error('Error fetching order for receipt:', err);
        setError('ไม่สามารถเชื่อมต่อเพื่อโหลดคำสั่งซื้อได้ในขณะนี้');
      } finally {
        setLoading(false);
      }
    };
    fetchOrder();
  }, [orderId, trackingAccessToken]);

  const handlePrint = () => {
    window.print();
  };

  const downloadReceipt = async () => {
    const input = document.getElementById('printable-receipt');
    if (input) {
      const canvas = await html2canvas(input);
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`receipt_${orderId}.pdf`);
    }
  };

  const itemsSubtotal = order?.items?.reduce(
    (sum: number, item: any) => sum + (Number(item.price || 0) * Number(item.quantity || 0)),
    0,
  ) || 0;
  const orderDiscount = Number(order?.discount || 0);
  const pointsRedeemed = Number(order?.points_redeemed || 0);
  const billedTo = order?.customer_name || 'Valued Customer';

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden no-print">
        <div className="bg-emerald-500 p-12 text-center text-white relative overflow-hidden">
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
          <motion.div 
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 200, damping: 20 }}
            className="w-24 h-24 bg-white rounded-full flex items-center justify-center mx-auto mb-6 shadow-2xl relative z-10"
          >
            <CheckCircle2 className="w-12 h-12 text-emerald-500" />
          </motion.div>
          <h1 className="text-4xl font-black mb-4 relative z-10">สั่งซื้อสำเร็จ!</h1>
          <p className="text-emerald-100 text-lg max-w-md mx-auto relative z-10">
            ขอบคุณที่ไว้วางใจ ProStore คำสั่งซื้อของคุณได้รับการยืนยันแล้ว
          </p>
        </div>

        <div className="p-8 md:p-12">
          {loading && (
            <div className="mb-8 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-sm font-medium text-slate-600">
              กำลังโหลดรายละเอียดคำสั่งซื้อ...
            </div>
          )}

          {!loading && error && (
            <div className="mb-8 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-medium text-rose-700">
              {error}
            </div>
          )}

          {!isLoggedIn && trackingAccessToken && (
            <div className="mb-8 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
              Tracking access code: <span className="font-mono font-bold">{trackingAccessToken}</span>
              <div className="mt-2 text-xs text-amber-800">
                กรุณาเก็บรหัสนี้ไว้ หากต้องการติดตามคำสั่งซื้อจากอุปกรณ์หรือ browser อื่น
              </div>
            </div>
          )}

          <div className="flex flex-col md:flex-row items-center justify-between gap-6 mb-12 p-6 bg-gray-50 rounded-2xl border border-gray-100">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center text-indigo-600 shrink-0">
                <Package className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm text-gray-500 font-medium">หมายเลขคำสั่งซื้อ</p>
                <p className="text-2xl font-black text-gray-900 font-mono tracking-tight">{orderId}</p>
              </div>
            </div>
            <div className="flex gap-3 w-full md:w-auto">
              <button 
                onClick={() => setShowReceipt(true)}
                disabled={!order}
                className="flex-1 md:flex-none bg-white border border-gray-200 text-gray-700 px-6 py-3 rounded-xl font-bold hover:bg-gray-50 transition-colors flex items-center justify-center gap-2 shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Printer className="w-4 h-4" /> ดูใบเสร็จ
              </button>
              <button 
                onClick={onTrackOrder}
                className="flex-1 md:flex-none bg-indigo-50 text-indigo-700 px-6 py-3 rounded-xl font-bold hover:bg-indigo-100 transition-colors flex items-center justify-center gap-2"
              >
                <Truck className="w-4 h-4" /> ติดตามพัสดุ
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <button 
              onClick={onGoHome}
              className="w-full bg-indigo-600 text-white py-4 rounded-xl font-bold hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-200 flex items-center justify-center gap-2 group"
            >
              เลือกซื้อสินค้าต่อ <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
            
            {isLoggedIn ? (
              <button 
                onClick={onGoAccount}
                className="w-full bg-white border-2 border-indigo-600 text-indigo-600 py-4 rounded-xl font-bold hover:bg-indigo-50 transition-colors flex items-center justify-center gap-2"
              >
                ดูประวัติการสั่งซื้อ
              </button>
            ) : (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-amber-900">สมัครสมาชิกวันนี้</p>
                  <p className="text-xs text-amber-700">รับแต้มสะสมจากคำสั่งซื้อนี้ทันที!</p>
                </div>
                <button className="bg-amber-500 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-amber-600 transition-colors">
                  สมัครเลย
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Printable Receipt Modal */}
      <AnimatePresence>
        {showReceipt && order && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 no-print"
          >
            <div className="absolute inset-0" onClick={() => setShowReceipt(false)}></div>
            <div id="printable-receipt" className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl relative z-10">
              {/* Header */}
              <div className="flex justify-between items-start p-8 border-b border-slate-100 no-print">
                <h2 className="text-2xl font-black text-slate-900">ใบเสร็จรับเงิน / Receipt</h2>
                <div className="flex gap-2">
                  <button onClick={handlePrint} className="p-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-colors">
                    <Printer className="w-5 h-5" />
                  </button>
                  <button onClick={downloadReceipt} className="p-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-colors">
                    <Download className="w-5 h-5" />
                  </button>
                  <button onClick={() => setShowReceipt(false)} className="p-2 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-100 transition-colors ml-4">
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Receipt Content */}
              <div className="p-12 bg-white relative overflow-hidden">
                {/* Store Info */}
                <div className="text-center mb-12">
                  <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <span className="text-white font-black text-2xl tracking-tighter">PRO</span>
                  </div>
                  <h1 className="text-2xl font-black text-slate-900 tracking-tight">PRO STORE CO., LTD.</h1>
                  <p className="text-slate-500 text-sm mt-1">123 Tech Avenue, Innovation District</p>
                  <p className="text-slate-500 text-sm">Bangkok 10110, Thailand</p>
                  <p className="text-slate-500 text-sm mt-2">Tax ID: 0105564000000</p>
                </div>

                {/* Receipt Details */}
                <div className="flex justify-between mb-12 pb-8 border-b-2 border-slate-900">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Billed To</p>
                    <p className="font-bold text-slate-900">{billedTo}</p>
                    <p className="text-sm text-slate-500">{order?.email || 'customer@example.com'}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Receipt No.</p>
                    <p className="font-mono font-bold text-slate-900 text-lg">{orderId}</p>
                    <p className="text-sm text-slate-500 mt-1">{new Date(order?.date || Date.now()).toLocaleString()}</p>
                  </div>
                </div>

                {/* Items */}
                <div className="mb-12">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b-2 border-slate-200">
                        <th className="py-3 text-xs font-bold text-slate-400 uppercase tracking-widest">Description</th>
                        <th className="py-3 text-xs font-bold text-slate-400 uppercase tracking-widest text-center">Qty</th>
                        <th className="py-3 text-xs font-bold text-slate-400 uppercase tracking-widest text-right">Price</th>
                        <th className="py-3 text-xs font-bold text-slate-400 uppercase tracking-widest text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {order?.items?.map((item: any, index: number) => (
                        <tr key={index}>
                          <td className="py-4">
                            <p className="font-bold text-slate-900">{item.name || 'Product'}</p>
                            {item.variantLabel ? (
                              <p className="text-xs text-slate-500 mt-1">{item.variantLabel}</p>
                            ) : (item.selectedColor || item.color || item.selectedSize || item.size) ? (
                              <p className="text-xs text-slate-500 mt-1">
                                {(item.selectedColor || item.color) && `Color: ${item.selectedColor || item.color}`} {(item.selectedSize || item.size) && `Size: ${item.selectedSize || item.size}`}
                              </p>
                          ) : null}
                          </td>
                          <td className="py-4 text-center font-medium text-slate-700">{item.quantity}</td>
                          <td className="py-4 text-right font-medium text-slate-700">฿{Number(item.price || 0).toLocaleString()}</td>
                          <td className="py-4 text-right font-bold text-slate-900">฿{(Number(item.price || 0) * Number(item.quantity || 0)).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Totals */}
                <div className="w-full max-w-xs ml-auto space-y-3">
                  <div className="flex justify-between text-slate-500">
                    <span>Items</span>
                    <span>฿{itemsSubtotal.toLocaleString(undefined, {maximumFractionDigits: 2})}</span>
                  </div>
                  {orderDiscount > 0 && (
                    <div className="flex justify-between text-slate-500">
                      <span>Discount</span>
                      <span>-฿{orderDiscount.toLocaleString(undefined, {maximumFractionDigits: 2})}</span>
                    </div>
                  )}
                  {pointsRedeemed > 0 && (
                    <div className="flex justify-between text-slate-500">
                      <span>Points redeemed</span>
                      <span>-฿{pointsRedeemed.toLocaleString(undefined, {maximumFractionDigits: 2})}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-500">
                    <span>Delivery</span>
                    <span className="capitalize">{order?.deliveryMethod || '-'}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Payment</span>
                    <span>{order?.paymentMethod || '-'}</span>
                  </div>
                  <div className="flex justify-between text-xl font-black pt-4 border-t-2 border-slate-900">
                    <span className="uppercase">Charged Total</span>
                    <span className="text-indigo-600">฿{Number(order?.total || 0).toLocaleString()}</span>
                  </div>
                </div>

                {/* Footer */}
                <div className="mt-16 pt-8 border-t border-dashed border-slate-200 text-center">
                  <p className="text-xs text-slate-400 mb-4 italic">Thank you for shopping with us!</p>
                  <div className="flex justify-center gap-8 opacity-20 grayscale">
                    <ShieldCheck className="w-8 h-8" />
                    <Truck className="w-8 h-8" />
                    <Package className="w-8 h-8" />
                  </div>
                  <div className="mt-8 flex justify-center">
                    <QrCode className="w-16 h-16 text-slate-200" />
                  </div>
                </div>

                {/* Watermark */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-45 pointer-events-none opacity-[0.03] text-8xl font-black uppercase whitespace-nowrap">
                  ProStore POS
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
          #printable-receipt { 
            box-shadow: none !important; 
            border: none !important; 
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            max-width: none !important;
          }
        }
      `}</style>
    </div>
  );
}

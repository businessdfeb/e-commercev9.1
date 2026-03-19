import React, { useState, useEffect, useRef } from 'react';
import { 
  ShoppingBag, Plus, Search, Filter, FileText, Edit, Truck, MapPin, Package, Activity, CreditCard, Printer, CheckCircle, XCircle, Trash2, AlertTriangle, RefreshCw, Download, Settings
} from 'lucide-react';
import { useReactToPrint } from 'react-to-print';
import Barcode from 'react-barcode';
import html2canvas from 'html2canvas';
import { Order, Product, Batch, RawMaterial } from '../../types';
import { useLanguage } from '../../i18n/LanguageContext';
import { ViewHeader, KpiCard, StatusBadge, ProgressBar } from './AdminShared';

import { useProducts } from '../ProductContext';
import { useOrders } from '../OrderContext';

type CreateOrderItemDraft = {
  productId: string;
  quantity: number;
};

export function OMSView() {
  const { t } = useLanguage();
  const { products, updateProduct, refreshProducts } = useProducts();
  const { orders, addOrder, refreshOrders, updateOrder, deleteOrder: contextDeleteOrder } = useOrders();
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<Order['status'] | 'All'>('All');
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [receiptWidth, setReceiptWidth] = useState<'80mm' | '58mm'>('80mm');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);
  const [createOrderError, setCreateOrderError] = useState('');
  const [createOrderForm, setCreateOrderForm] = useState({
    customerName: '',
    email: '',
    phone: '',
    paymentMethod: 'COD',
    deliveryMethod: 'pickup' as 'pickup' | 'shipping',
    shippingAddress: '',
    note: '',
  });
  const [createOrderDraftItem, setCreateOrderDraftItem] = useState<CreateOrderItemDraft>({
    productId: '',
    quantity: 1,
  });
  const [createOrderItems, setCreateOrderItems] = useState<CreateOrderItemDraft[]>([]);
  const receiptRef = useRef<HTMLDivElement>(null);

  const getCustomerLabel = (order: Order) => String(order.customer_name || order.customer || 'Guest');
  const formatOrderDate = (value?: string) => {
    if (!value) return '-';
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return value;
    }
    return parsed.toLocaleString('th-TH');
  };

  const handlePrintReceipt = useReactToPrint({
    contentRef: receiptRef,
    documentTitle: `Receipt_${selectedOrder?.id || 'Order'}`,
  });

  const filteredOrders = orders.filter((order) => {
    const searchLower = searchQuery.toLowerCase();
    const customerLabel = getCustomerLabel(order);
    return (
      (order.id.toLowerCase().includes(searchLower)
        || customerLabel.toLowerCase().includes(searchLower))
      && (statusFilter === 'All' || order.status === statusFilter)
    );
  });

  const toggleOrderSelection = (id: string) => {
    setSelectedOrderIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleAllOrders = () => {
    const allSelected = filteredOrders.length > 0 && filteredOrders.every(o => selectedOrderIds.includes(o.id));
    if (allSelected) {
      const filteredIds = filteredOrders.map(o => o.id);
      setSelectedOrderIds(prev => prev.filter(id => !filteredIds.includes(id)));
    } else {
      const filteredIds = filteredOrders.map(o => o.id);
      setSelectedOrderIds(prev => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const downloadReceipt = async () => {
    if (receiptRef.current) {
      try {
        const canvas = await html2canvas(receiptRef.current, {
          scale: 2,
          logging: false,
          useCORS: true,
          backgroundColor: '#ffffff'
        });
        
        const dataUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `receipt-${selectedOrder?.id || 'order'}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch (err) {
        console.error('Error downloading receipt:', err);
        alert('Failed to download receipt');
      }
    }
  };

  const handleBulkStatusUpdate = async (status: Order['status']) => {
    if (selectedOrderIds.length === 0) return;
    if (confirm(`Update ${selectedOrderIds.length} orders to ${status}?`)) {
      const shouldRefreshProducts = status === 'Cancelled'
        && selectedOrderIds.some(id => orders.find(o => o.id === id)?.status !== 'Cancelled');
      for (const id of selectedOrderIds) {
        const order = orders.find(o => o.id === id);
        if (order) {
          await updateOrder({ ...order, status });
        }
      }
      setSelectedOrderIds([]);
      if (shouldRefreshProducts) {
        void refreshProducts();
      }
      alert('Bulk update successful');
    }
  };

  const updateStatus = async (id: string, status: Order['status']) => {
    const order = orders.find(o => o.id === id);
    if (order) {
      await updateOrder({ ...order, status });
      if (selectedOrder?.id === id) setSelectedOrder({ ...order, status });
      if (status === 'Cancelled' && order.status !== 'Cancelled') {
        void refreshProducts();
      }
    }
  };

  const handleDeleteOrder = async (id: string) => {
    if (!confirm('Are you sure you want to delete this order? Stock will be restored if order is not cancelled.')) return;

    const deletedOrder = orders.find(o => o.id === id);
    await contextDeleteOrder(id);
    if (selectedOrder?.id === id) setSelectedOrder(null);
    if (deletedOrder?.status !== 'Cancelled') {
      void refreshProducts();
    }
    alert('Order deleted successfully');
  };

  const handlePrintLabel = () => {
    alert('🖨️ Printing Delivery Label...');
  };

  const handleExportCSV = () => {
    const headers = ['Order ID', 'Customer', 'Date', 'Total', 'Status', 'Payment Method'];
    const dataToExport = selectedOrderIds.length > 0 
      ? orders.filter(o => selectedOrderIds.includes(o.id))
      : filteredOrders;
    const rows = dataToExport.map(o => [
      o.id,
      getCustomerLabel(o),
      formatOrderDate(o.date),
      o.total,
      o.status,
      o.paymentMethod || '',
    ]);
    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `orders_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const selectedProductForCreate = products.find((product) => product.id === createOrderDraftItem.productId);
  const createOrderDetailedItems = createOrderItems.map((item) => {
    const product = products.find((entry) => entry.id === item.productId);
    const unitPrice = product?.flashSalePrice || product?.price || 0;
    return {
      draft: item,
      product,
      unitPrice,
      lineTotal: unitPrice * item.quantity,
    };
  });
  const createOrderSubtotal = createOrderDetailedItems.reduce((sum, item) => sum + item.lineTotal, 0);

  const openCreateOrderModal = () => {
    setCreateOrderError('');
    setCreateOrderForm({
      customerName: '',
      email: '',
      phone: '',
      paymentMethod: 'COD',
      deliveryMethod: 'pickup',
      shippingAddress: '',
      note: '',
    });
    setCreateOrderDraftItem({
      productId: products[0]?.id || '',
      quantity: 1,
    });
    setCreateOrderItems([]);
    setIsCreateModalOpen(true);
  };

  const handleAddCreateOrderItem = () => {
    setCreateOrderError('');

    if (!selectedProductForCreate) {
      setCreateOrderError('Please select a product.');
      return;
    }

    if (createOrderDraftItem.quantity < 1) {
      setCreateOrderError('Quantity must be at least 1.');
      return;
    }

    const existingQuantity = createOrderItems
      .filter((item) => item.productId === createOrderDraftItem.productId)
      .reduce((sum, item) => sum + item.quantity, 0);
    const requestedQuantity = existingQuantity + createOrderDraftItem.quantity;

    if ((selectedProductForCreate.stock || 0) < requestedQuantity) {
      setCreateOrderError('Not enough stock for this product.');
      return;
    }

    setCreateOrderItems((prev) => {
      const existingItem = prev.find((item) => item.productId === createOrderDraftItem.productId);
      if (!existingItem) {
        return [...prev, createOrderDraftItem];
      }

      return prev.map((item) => (
        item.productId === createOrderDraftItem.productId
          ? { ...item, quantity: item.quantity + createOrderDraftItem.quantity }
          : item
      ));
    });
    setCreateOrderDraftItem({
      productId: products[0]?.id || '',
      quantity: 1,
    });
  };

  const handleRemoveCreateOrderItem = (productId: string) => {
    setCreateOrderItems((prev) => prev.filter((item) => item.productId !== productId));
  };

  const handleCreateOrder = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCreateOrderError('');

    if (createOrderForm.deliveryMethod === 'shipping' && !createOrderForm.shippingAddress.trim()) {
      setCreateOrderError('Shipping address is required for delivery orders.');
      return;
    }

    if (createOrderItems.length === 0) {
      setCreateOrderError('Add at least one item to the order.');
      return;
    }

    const invalidItem = createOrderDetailedItems.find((item) => !item.product);
    if (invalidItem) {
      setCreateOrderError('One or more selected products are no longer available.');
      return;
    }

    const outOfStockItem = createOrderDetailedItems.find((item) => (item.product?.stock || 0) < item.draft.quantity);
    if (outOfStockItem) {
      setCreateOrderError(`Not enough stock for ${outOfStockItem.product?.name || 'a selected product'}.`);
      return;
    }

    const total = createOrderSubtotal;

    setIsCreatingOrder(true);
    try {
      const createdOrderId = await addOrder({
        customer_id: 'guest',
        customer_name: createOrderForm.customerName.trim() || 'Guest',
        email: createOrderForm.email.trim(),
        phone: createOrderForm.phone.trim(),
        items: createOrderDetailedItems.map((item) => ({
          id: item.product!.id,
          name: item.product!.name,
          price: item.unitPrice,
          quantity: item.draft.quantity,
          category: item.product!.category,
        })),
        paymentMethod: createOrderForm.paymentMethod,
        deliveryMethod: createOrderForm.deliveryMethod,
        shippingAddress: createOrderForm.deliveryMethod === 'pickup'
          ? 'Store Pickup'
          : createOrderForm.shippingAddress.trim(),
        note: createOrderForm.note.trim(),
        total,
      });

      const createdOrder: Order = {
        id: createdOrderId || `TEMP-${Date.now()}`,
        customer: 'guest',
        customer_name: createOrderForm.customerName.trim() || 'Guest',
        date: new Date().toISOString(),
        total,
        status: 'Pending',
        items: createOrderDetailedItems.map((item) => ({
          id: item.product!.id,
          product: item.product!.id,
          productId: item.product!.id,
          name: item.product!.name,
          image: item.product!.image,
          category: item.product!.category,
          price: item.unitPrice,
          quantity: item.draft.quantity,
        })),
        paymentMethod: createOrderForm.paymentMethod,
        shippingAddress: createOrderForm.deliveryMethod === 'pickup'
          ? 'Store Pickup'
          : createOrderForm.shippingAddress.trim(),
        deliveryMethod: createOrderForm.deliveryMethod,
        phone: createOrderForm.phone.trim(),
        email: createOrderForm.email.trim(),
        note: createOrderForm.note.trim(),
      };

      setSelectedOrder(createdOrder);
      setSearchQuery('');
      setIsCreateModalOpen(false);
      await refreshOrders();
    } catch (error: any) {
      setCreateOrderError(error?.message || 'Failed to create order.');
    } finally {
      setIsCreatingOrder(false);
    }
  };

  return (
    <div id="oms-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('oms')} 
        description={t('omsDesc')}
        icon={ShoppingBag}
        actions={
          <button id="oms-create-order-btn" onClick={openCreateOrderModal} className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 hover:shadow-lg hover:shadow-indigo-200 transition-all flex items-center gap-2">
            <Plus className="w-4 h-4" /> {t('createOrder')}
          </button>
        }
      />
      <div className="flex justify-between items-center bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex gap-3 items-center">
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
            <input 
              id="oms-search-input" 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchOrderPlaceholder')} 
              className="pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all w-64 font-mono" 
            />
          </div>
          <button id="oms-filter-btn" className="px-4 py-2 border border-slate-200 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-slate-50 hover:border-indigo-300 hover:text-indigo-600 transition-all text-slate-600">
            <Filter className="w-4 h-4" /> {t('filter')}
          </button>
          <button id="oms-export-btn" onClick={handleExportCSV} className="px-4 py-2 border border-slate-200 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-slate-50 hover:border-indigo-300 hover:text-indigo-600 transition-all text-slate-600">
            <FileText className="w-4 h-4" /> {t('exportCSV')}
          </button>
          
          <div className="h-8 w-px bg-slate-200 mx-2"></div>
          
          <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
            {(['All', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'] as const).map(status => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                  statusFilter === status 
                    ? 'bg-white text-indigo-600 shadow-sm' 
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {t(status.toLowerCase())}
              </button>
            ))}
          </div>
          
          {selectedOrderIds.length > 0 && (
            <div className="flex items-center gap-2 ml-4 px-3 py-1.5 bg-indigo-50 border border-indigo-100 rounded-lg animate-in fade-in slide-in-from-left-2 shadow-sm">
              <span className="text-xs font-bold text-indigo-700">{selectedOrderIds.length} {t('selected')}</span>
              <div className="h-4 w-px bg-indigo-200 mx-1"></div>
              <select 
                onChange={(e) => {
                  handleBulkStatusUpdate(e.target.value as any);
                  e.target.value = "";
                }}
                className="text-xs bg-transparent border-none focus:ring-0 font-bold text-indigo-600 cursor-pointer outline-none"
                defaultValue=""
              >
                <option value="" disabled>{t('bulkActions')}</option>
                <option value="Processing">{t('markProcessing')}</option>
                <option value="Shipped">{t('markShipped')}</option>
                <option value="Delivered">{t('markDelivered')}</option>
                <option value="Cancelled">{t('cancelOrders')}</option>
              </select>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Order List */}
        <div id="oms-order-list" className="xl:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 w-10 text-center">
                    <input 
                      type="checkbox" 
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      checked={filteredOrders.length > 0 && filteredOrders.every(o => selectedOrderIds.includes(o.id))}
                      onChange={toggleAllOrders}
                    />
                  </th>
                  <th className="px-4 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider text-center">No.</th>
                  <th className="px-4 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('orderId')}</th>
                  <th className="px-4 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('customer')}</th>
                  <th className="px-4 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('date')}</th>
                  <th className="px-4 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider text-right">{t('total')}</th>
                  <th className="px-4 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider text-center">{t('status')}</th>
                  <th className="px-4 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider text-center">{t('action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((order, index) => (
                  <tr key={order.id} className={`hover:bg-slate-50 transition-colors cursor-pointer group ${selectedOrder?.id === order.id ? 'bg-indigo-50/30' : ''}`} onClick={() => setSelectedOrder(order)}>
                    <td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <input 
                        type="checkbox" 
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        checked={selectedOrderIds.includes(order.id)}
                        onChange={() => toggleOrderSelection(order.id)}
                      />
                    </td>
                    <td className="px-4 py-3 text-center text-xs text-slate-400 font-mono">{index + 1}</td>
                    <td className="px-4 py-3 font-bold text-indigo-600 font-mono text-xs group-hover:text-indigo-700">{order.id}</td>
                    <td className="px-4 py-3 text-slate-700">
                  <div className="font-semibold flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] text-slate-500 font-bold">
                      {getCustomerLabel(order).charAt(0)}
                    </div>
                    {getCustomerLabel(order)}
                  </div>
                      <div className="text-[10px] text-slate-400 ml-8">{order.email}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-500 font-mono text-xs">{formatOrderDate(order.date)}</td>
                    <td className="px-4 py-3 text-slate-900 font-mono text-right font-bold">฿{(order.total || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-center"><StatusBadge status={order.status} /></td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={(e) => { e.stopPropagation(); setSelectedOrder(order); }} className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors">
                        <Edit className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Order Detail Panel */}
        <div id="oms-order-detail" className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col h-[calc(100vh-12rem)] sticky top-24 overflow-hidden">
          {selectedOrder ? (
            <>
              <div className="p-5 border-b border-slate-100 flex justify-between items-start bg-slate-50/50">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 font-mono">{selectedOrder.id}</h3>
                  <p className="text-xs text-slate-500 font-mono mt-1">{formatOrderDate(selectedOrder.date)}</p>
                </div>
                <StatusBadge status={selectedOrder.status} />
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-6">
                {/* Customer Info */}
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-slate-100 rounded flex items-center justify-center border border-slate-200 text-slate-500 shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{getCustomerLabel(selectedOrder)}</p>
                    <p className="text-xs text-slate-500 font-mono">{selectedOrder.email}</p>
                    <p className="text-xs text-slate-500 font-mono">{selectedOrder.phone}</p>
                  </div>
                </div>
                
                {/* Delivery Info */}
                <div className="bg-slate-50 rounded border border-slate-200 p-4 space-y-3">
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-2">
                    <Truck className="w-3 h-3" /> {t('deliveryAndPayment')}
                  </h4>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="block text-[10px] text-slate-400 uppercase">{t('deliveryMethod')}</span>
                      <span className={`inline-flex items-center gap-1.5 text-xs font-medium mt-1 ${
                        selectedOrder.deliveryMethod === 'pickup' ? 'text-amber-700' : 'text-blue-700'
                      }`}>
                        {selectedOrder.deliveryMethod === 'pickup' ? <MapPin className="w-3 h-3" /> : <Truck className="w-3 h-3" />}
                        {selectedOrder.deliveryMethod === 'pickup' ? t('storePickup') : t('standardShipping')}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-400 uppercase">{t('payment')}</span>
                      <span className="block text-xs font-medium text-slate-700 mt-1">{selectedOrder.paymentMethod || 'Standard'}</span>
                    </div>
                  </div>

                  {selectedOrder.deliveryMethod !== 'pickup' && (
                    <div>
                      <span className="block text-[10px] text-slate-400 uppercase mb-1">{t('shippingAddress')}</span>
                      <p className="text-xs text-slate-700 leading-relaxed bg-white p-2 rounded border border-slate-100">
                        {selectedOrder.shippingAddress || '-'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Customer Note */}
                {selectedOrder.note && (
                  <div className="bg-amber-50 rounded border border-amber-200 p-4">
                    <h4 className="text-xs font-bold text-amber-800 uppercase tracking-wider mb-2 flex items-center gap-2">
                      <FileText className="w-3 h-3" /> {t('customerNote')}
                    </h4>
                    <p className="text-xs text-amber-900 leading-relaxed italic">
                      "{selectedOrder.note}"
                    </p>
                  </div>
                )}

                {/* Order Items */}
                <div>
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Package className="w-3 h-3" /> {t('orderItems')}
                  </h4>
                  <div className="space-y-2">
                    {selectedOrder.items?.map((item, idx) => (
                      <div key={`${item.id || item.productId || item.name}-${item.variantId || item.selectedColor || item.selectedSize || 'default'}-${idx}`} className="flex justify-between text-sm py-2 border-b border-slate-50 last:border-0">
                        <div className="flex gap-3">
                          <span className="text-slate-400 font-mono w-4">{item.quantity}x</span>
                          <span className="text-slate-700">{item.name}</span>
                        </div>
                        <span className="text-slate-900 font-mono">฿{( (item.price || 0) * (item.quantity || 0) ).toLocaleString()}</span>
                      </div>
                    )) || <p className="text-sm text-slate-400 italic">No items data</p>}
                  </div>
                  
                  <div className="flex justify-between items-center pt-4 mt-2 border-t border-slate-100">
                    <span className="font-bold text-slate-900">{t('totalAmount')}</span>
                    <span className="font-bold text-indigo-600 text-lg font-mono">฿{(selectedOrder.total || 0).toLocaleString()}</span>
                  </div>
                </div>

                {/* Order Timeline */}
                <div>
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Activity className="w-3 h-3" /> {t('orderTimeline')}
                  </h4>
                  <div className="relative border-l border-slate-200 ml-3 space-y-6">
                      <div className="relative pl-6">
                        <div className="absolute -left-1.5 top-1.5 w-3 h-3 rounded-full bg-indigo-600 ring-4 ring-white"></div>
                        <p className="text-sm font-bold text-slate-900">{t('orderPlaced')}</p>
                      <p className="text-xs text-slate-500">{formatOrderDate(selectedOrder.date)}</p>
                    </div>
                    {['Processing', 'Shipped', 'Delivered'].includes(selectedOrder.status) && (
                      <div className="relative pl-6">
                        <div className="absolute -left-1.5 top-1.5 w-3 h-3 rounded-full bg-indigo-600 ring-4 ring-white"></div>
                        <p className="text-sm font-bold text-slate-900">{t('paymentConfirmed')}</p>
                        <p className="text-xs text-slate-500">{formatOrderDate(selectedOrder.date)}</p>
                      </div>
                    )}
                    {['Shipped', 'Delivered'].includes(selectedOrder.status) && (
                      <div className="relative pl-6">
                        <div className="absolute -left-1.5 top-1.5 w-3 h-3 rounded-full bg-indigo-600 ring-4 ring-white"></div>
                        <p className="text-sm font-bold text-slate-900">{t('orderShipped')}</p>
                        <p className="text-xs text-slate-500">{formatOrderDate(selectedOrder.date)}</p>
                      </div>
                    )}
                    {selectedOrder.status === 'Delivered' && (
                      <div className="relative pl-6">
                        <div className="absolute -left-1.5 top-1.5 w-3 h-3 rounded-full bg-emerald-500 ring-4 ring-white"></div>
                        <p className="text-sm font-bold text-slate-900">{t('delivered')}</p>
                        <p className="text-xs text-slate-500">{formatOrderDate(selectedOrder.date)}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-5 border-t border-slate-200 bg-slate-50 space-y-2">
                <button 
                  id="oms-action-confirm-payment"
                  onClick={() => updateStatus(selectedOrder.id, 'Processing')}
                  disabled={selectedOrder.status !== 'Pending'}
                  className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-2 rounded text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:bg-slate-300 shadow-sm"
                >
                  <CreditCard className="w-4 h-4" /> {t('confirmPayment')}
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button 
                    id="oms-action-print-label"
                    onClick={handlePrintLabel}
                    className="flex items-center justify-center gap-2 bg-white border border-slate-300 text-slate-700 py-2 rounded text-sm font-medium hover:bg-slate-50"
                  >
                    <Printer className="w-4 h-4" /> {t('printLabel')}
                  </button>
                  <div className="flex gap-1">
                    <button 
                      id="oms-action-print-receipt"
                      onClick={() => handlePrintReceipt()}
                      className="flex-1 flex items-center justify-center gap-2 bg-white border border-slate-300 text-slate-700 py-2 rounded text-sm font-medium hover:bg-slate-50"
                    >
                      <FileText className="w-4 h-4" /> {t('printReceipt')}
                    </button>
                    <button 
                      onClick={downloadReceipt}
                      className="w-10 flex items-center justify-center bg-white border border-slate-300 text-slate-700 py-2 rounded text-sm font-medium hover:bg-slate-50"
                      title="Download Receipt"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                  <button 
                    id="oms-action-mark-shipped"
                    onClick={() => updateStatus(selectedOrder.id, selectedOrder.deliveryMethod === 'pickup' ? 'Processing' : 'Shipped')}
                    disabled={selectedOrder.status === 'Shipped' || selectedOrder.status === 'Delivered' || (selectedOrder.deliveryMethod === 'pickup' && selectedOrder.status === 'Processing')}
                    className="flex items-center justify-center gap-2 bg-emerald-600 text-white py-2 rounded text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 disabled:bg-slate-300"
                  >
                    {selectedOrder.deliveryMethod === 'pickup' ? (
                      <>
                        <CheckCircle className="w-4 h-4" /> {t('readyForPickup')}
                      </>
                    ) : (
                      <>
                        <Truck className="w-4 h-4" /> {t('shipOrder')}
                      </>
                    )}
                  </button>
                  <button 
                    id="oms-action-mark-delivered"
                    onClick={() => updateStatus(selectedOrder.id, 'Delivered')}
                    disabled={selectedOrder.status === 'Delivered'}
                    className="flex items-center justify-center gap-2 bg-indigo-600 text-white py-2 rounded text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:bg-slate-300"
                  >
                    <CheckCircle className="w-4 h-4" /> {t('markDelivered')}
                  </button>
                  <button 
                    id="oms-action-cancel"
                    onClick={() => updateStatus(selectedOrder.id, 'Cancelled' as any)}
                    disabled={selectedOrder.status === 'Delivered' || selectedOrder.status === 'Cancelled' as any}
                    className="flex items-center justify-center gap-2 bg-red-600 text-white py-2 rounded text-sm font-medium hover:bg-red-700 disabled:opacity-50 disabled:bg-slate-300"
                  >
                    <XCircle className="w-4 h-4" /> {t('cancelOrder')}
                  </button>
                  <button 
                    id="oms-action-delete"
                    onClick={() => handleDeleteOrder(selectedOrder.id)}
                    className="flex items-center justify-center gap-2 bg-white border border-rose-200 text-rose-600 py-2 rounded text-sm font-medium hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" /> {t('deleteOrder')}
                  </button>
                </div>

                <div className="flex items-center justify-between bg-slate-100 p-2 rounded text-xs mt-2">
                  <div className="flex items-center gap-1 text-slate-500">
                    <Settings className="w-3 h-3" />
                    <span>Receipt Size</span>
                  </div>
                  <div className="flex bg-white rounded border border-slate-200">
                    <button
                      onClick={() => setReceiptWidth('58mm')}
                      className={`px-2 py-0.5 rounded transition-colors ${
                        receiptWidth === '58mm' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      58mm
                    </button>
                    <button
                      onClick={() => setReceiptWidth('80mm')}
                      className={`px-2 py-0.5 rounded transition-colors ${
                        receiptWidth === '80mm' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      80mm
                    </button>
                  </div>
                </div>

              </div>
            </>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-slate-400">
              <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                <ShoppingBag className="w-8 h-8 opacity-20" />
              </div>
              <p className="text-sm">{t('selectOrderToView')}</p>
            </div>
          )}
        </div>
      </div>

      {/* Hidden Receipt for Printing (Off-screen) */}
      <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
        <div 
          ref={receiptRef} 
          className="p-4 font-mono text-black bg-white" 
          style={{ 
            width: receiptWidth, 
            margin: '0 auto',
            fontSize: receiptWidth === '58mm' ? '10px' : '12px'
          }}
        >
          <div className="text-center mb-4">
            <h1 className="font-bold text-xl uppercase">ProStore</h1>
            <p className="text-xs">Vientiane, Laos</p>
            <p className="text-xs">Tel: +856 20 5555 5555</p>
            <p className="text-xs mt-2 font-bold">{selectedOrder?.id}</p>
            <p className="text-xs">{formatOrderDate(selectedOrder?.date)}</p>
          </div>
          
          <div className="border-t border-b border-black border-dashed py-2 mb-2">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left">
                  <th className="pb-1">{t('item')}</th>
                  <th className="pb-1 text-right">{t('qty')}</th>
                  <th className="pb-1 text-right">{t('price')}</th>
                </tr>
              </thead>
              <tbody>
                {selectedOrder?.items?.map((item: any) => (
                  <tr key={item.id}>
                    <td className={`py-1 pr-2 truncate ${receiptWidth === '58mm' ? 'max-w-[25mm]' : 'max-w-[40mm]'}`}>
                      {item.name}
                    </td>
                    <td className="py-1 text-right">{item.quantity}</td>
                    <td className="py-1 text-right">{(item.price * item.quantity).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          <div className="space-y-1 mb-4 text-xs">
            <div className="flex justify-between">
              <span>{t('subtotal')}</span>
              <span>฿{selectedOrder?.items?.reduce((sum: number, item: any) => sum + (item.price * item.quantity), 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between font-bold text-sm border-t border-black border-dashed pt-1 mt-1">
              <span>{t('total')}</span>
              <span>฿{selectedOrder?.total.toLocaleString()}</span>
            </div>
          </div>
          
          <div className="text-center text-xs mt-6">
            <div className="flex justify-center mb-2">
              <Barcode 
                value={(selectedOrder?.id && selectedOrder.id.length > 0) ? selectedOrder.id : '0000'} 
                width={receiptWidth === '58mm' ? 1 : 1.5} 
                height={30} 
                fontSize={10} 
                displayValue={false} 
              />
            </div>
            <p>{t('thankYouShopping')}</p>
            <p>www.prostore.la</p>
          </div>
        </div>
      </div>

      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-bold text-slate-900">Create Order</h3>
                <p className="text-sm text-slate-500">Create a manual order from the admin console.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="px-3 py-1.5 rounded-lg text-sm font-medium text-slate-500 hover:bg-slate-100"
              >
                {t('cancel')}
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('customer')}</label>
                  <input
                    type="text"
                    value={createOrderForm.customerName}
                    onChange={(e) => setCreateOrderForm((prev) => ({ ...prev, customerName: e.target.value }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    placeholder="Guest customer"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('email')}</label>
                  <input
                    type="email"
                    value={createOrderForm.email}
                    onChange={(e) => setCreateOrderForm((prev) => ({ ...prev, email: e.target.value }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    placeholder="customer@example.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('phone')}</label>
                  <input
                    type="text"
                    value={createOrderForm.phone}
                    onChange={(e) => setCreateOrderForm((prev) => ({ ...prev, phone: e.target.value }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    placeholder="020..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('payment')}</label>
                  <select
                    value={createOrderForm.paymentMethod}
                    onChange={(e) => setCreateOrderForm((prev) => ({ ...prev, paymentMethod: e.target.value }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="COD">COD</option>
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Item Product</label>
                  <select
                    value={createOrderDraftItem.productId}
                    onChange={(e) => setCreateOrderDraftItem((prev) => ({ ...prev, productId: e.target.value }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="" disabled>Select a product</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name} ({product.stock || 0} in stock)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('qty')}</label>
                  <input
                    type="number"
                    min={1}
                    value={createOrderDraftItem.quantity}
                    onChange={(e) => setCreateOrderDraftItem((prev) => ({ ...prev, quantity: Number(e.target.value) || 1 }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('deliveryMethod')}</label>
                  <select
                    value={createOrderForm.deliveryMethod}
                    onChange={(e) => setCreateOrderForm((prev) => ({ ...prev, deliveryMethod: e.target.value as 'pickup' | 'shipping' }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="pickup">Store Pickup</option>
                    <option value="shipping">Standard Shipping</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('total')}</label>
                  <div className="w-full p-2 border border-slate-100 bg-slate-50 rounded-lg text-sm font-mono text-slate-700">
                    ฿{createOrderSubtotal.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">Order Items</h4>
                    <p className="text-xs text-slate-500">Add one or more products before creating the order.</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCreateOrderItem}
                    disabled={products.length === 0}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    Add Item
                  </button>
                </div>

                {createOrderItems.length > 0 ? (
                  <div className="space-y-2">
                    {createOrderDetailedItems.map((item) => (
                      <div key={item.draft.productId} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
                        <div>
                          <div className="text-sm font-bold text-slate-900">{item.product?.name || item.draft.productId}</div>
                          <div className="text-xs text-slate-500">
                            Qty {item.draft.quantity} x ฿{item.unitPrice.toLocaleString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-sm font-mono font-bold text-slate-700">฿{item.lineTotal.toLocaleString()}</div>
                          <button
                            type="button"
                            onClick={() => handleRemoveCreateOrderItem(item.draft.productId)}
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                            title="Remove item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-5 text-sm text-slate-500">
                    No items added yet.
                  </div>
                )}
              </div>

              {createOrderForm.deliveryMethod === 'shipping' && (
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('shippingAddress')}</label>
                  <textarea
                    value={createOrderForm.shippingAddress}
                    onChange={(e) => setCreateOrderForm((prev) => ({ ...prev, shippingAddress: e.target.value }))}
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm h-24"
                    placeholder="Enter shipping address"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('note')}</label>
                <textarea
                  value={createOrderForm.note}
                  onChange={(e) => setCreateOrderForm((prev) => ({ ...prev, note: e.target.value }))}
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm h-24"
                  placeholder="Optional note"
                />
              </div>

              {createOrderError && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  {createOrderError}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="flex-1 py-2 border border-slate-200 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isCreatingOrder || products.length === 0}
                  className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isCreatingOrder ? 'Creating...' : 'Create Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function ShiftManagementView() {
  const { t } = useLanguage();
  const [shifts, setShifts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchShifts();
  }, []);

  const fetchShifts = async () => {
    try {
      setError('');
      const token = localStorage.getItem('prostore_token');
      const res = await fetch('/api/shifts', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setShifts([]);
          setError('Shift records are available only to signed-in staff and admin accounts.');
          return;
        }
        throw new Error('Failed to fetch shifts');
      }
      const data = await res.json();
      setShifts(data);
    } catch (err) {
      console.error(err);
      setError('Unable to load shift records right now.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('shiftManagement')} 
        description="Monitor and manage staff shifts and cash drawers."
        icon={Activity}
      />

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {error}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('no')}</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">Register</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('staffName')}</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('startTime')}</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('endTime')}</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">Orders</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">Sales</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('startingCash')}</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">Expected Cash</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('actualCash')}</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">Variance</th>
              <th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider">{t('status')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shifts.map((shift, index) => (
              <tr key={shift.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4 text-slate-400 font-mono">{index + 1}</td>
                <td className="px-6 py-4 text-slate-700 font-medium">{shift.register_label || 'Register 1'}</td>
                <td className="px-6 py-4 font-bold text-slate-900">{shift.userName}</td>
                <td className="px-6 py-4 text-slate-600 font-mono text-xs">{new Date(shift.start_time).toLocaleString()}</td>
                <td className="px-6 py-4 text-slate-600 font-mono text-xs">{shift.end_time ? new Date(shift.end_time).toLocaleString() : '-'}</td>
                <td className="px-6 py-4 font-mono text-slate-700">{Number(shift.orderCount || 0)}</td>
                <td className="px-6 py-4 font-mono text-slate-700">฿{Number(shift.salesTotal || 0).toLocaleString()}</td>
                <td className="px-6 py-4 font-mono">฿{shift.starting_cash.toLocaleString()}</td>
                <td className="px-6 py-4 font-mono text-slate-700">฿{Number(shift.expectedCash || 0).toLocaleString()}</td>
                <td className="px-6 py-4 font-mono">฿{shift.actual_cash?.toLocaleString() || '-'}</td>
                <td className={`px-6 py-4 font-mono ${Number(shift.cashVariance || 0) === 0 ? 'text-slate-500' : Number(shift.cashVariance || 0) > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {shift.actual_cash !== null && shift.actual_cash !== undefined
                    ? `฿${Number(shift.cashVariance || 0).toLocaleString()}`
                    : '-'}
                </td>
                <td className="px-6 py-4">
                  <StatusBadge status={shift.status} />
                </td>
              </tr>
            ))}
            {shifts.length === 0 && !isLoading && (
              <tr>
                <td colSpan={11} className="px-6 py-10 text-center text-slate-400 italic">No shift records found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function InventoryView() {
  const { t } = useLanguage();
  const { products, productsError, updateProduct, batches, addBatch, updateBatch, deleteBatch, rawMaterials, addRawMaterial, updateRawMaterial, deleteRawMaterial } = useProducts();
  const [activeSubTab, setActiveSubTab] = useState<'stock' | 'batches' | 'raw'>('stock');
  const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);
  const [isAddBatchModalOpen, setIsAddBatchModalOpen] = useState(false);
  const [isAddRawModalOpen, setIsAddRawModalOpen] = useState(false);
  const [adjustmentForm, setAdjustmentForm] = useState({ productId: '', quantity: 0, reason: 'restock', notes: '' });
  const [batchForm, setBatchForm] = useState<Partial<Batch>>({ productId: '', batchNumber: '', expiryDate: '', quantity: 0, status: 'active' });
  const [rawForm, setRawForm] = useState<Partial<RawMaterial>>({ name: '', unit: '', stock: 0, minStock: 0 });
  const printBatchLabelsRef = useRef<HTMLDivElement>(null);
  const printRawMaterialLabelsRef = useRef<HTMLDivElement>(null);

  const handlePrintBatchLabels = useReactToPrint({
    contentRef: printBatchLabelsRef,
    documentTitle: 'Batch_Labels',
  });

  const handlePrintRawMaterialLabels = useReactToPrint({
    contentRef: printRawMaterialLabelsRef,
    documentTitle: 'Raw_Material_Labels',
  });

  const handleAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    // Update product stock locally
    const product = products.find(p => p.id === adjustmentForm.productId);
    if (product) {
      updateProduct({ ...product, stock: Math.max(0, product.stock + adjustmentForm.quantity) });
    }
    setIsAdjustmentModalOpen(false);
    alert(t('stockAdjustedSuccess'));
  };

  const handleAddBatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (batchForm.id) {
      updateBatch(batchForm as Batch);
    } else {
      addBatch({ ...batchForm, id: `B${Date.now()}` } as Batch);
    }
    setIsAddBatchModalOpen(false);
    setBatchForm({ productId: '', batchNumber: '', expiryDate: '', quantity: 0, status: 'active' });
    alert(t('batchSavedSuccess'));
  };

  const handleAddRawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rawForm.id) {
      updateRawMaterial(rawForm as RawMaterial);
    } else {
      addRawMaterial({ ...rawForm, id: `R${Date.now()}` } as RawMaterial);
    }
    setIsAddRawModalOpen(false);
    setRawForm({ name: '', unit: '', stock: 0, minStock: 0 });
    alert(t('rawMaterialSavedSuccess'));
  };

  return (
    <div id="inventory-view" className="space-y-6 animate-in fade-in duration-300">
      <ViewHeader 
        title={t('inventory')} 
        description={t('inventoryDesc')}
        icon={Package}
        actions={
          <div className="flex gap-2">
            <button onClick={() => setIsAdjustmentModalOpen(true)} className="bg-white border border-slate-200 text-slate-700 px-4 py-2 rounded-lg text-sm font-bold hover:bg-slate-50 transition-all flex items-center gap-2">
              <RefreshCw className="w-4 h-4" /> {t('adjustStock')}
            </button>
            <button onClick={() => { setBatchForm({ productId: '', batchNumber: '', expiryDate: '', quantity: 0, status: 'active' }); setIsAddBatchModalOpen(true); }} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all flex items-center gap-2">
              <Plus className="w-4 h-4" /> {t('addBatch')}
            </button>
            <button id="inventory-add-raw-material" onClick={() => { setRawForm({ name: '', unit: '', stock: 0, minStock: 0 }); setIsAddRawModalOpen(true); }} className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-emerald-700 transition-all flex items-center gap-2">
              <Plus className="w-4 h-4" /> {t('addRawMaterial')}
            </button>
          </div>
        }
      />

      {productsError && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-medium text-amber-900">
          {productsError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <KpiCard title={t('totalStockValue')} value={`฿${products.reduce((sum, p) => sum + (p.price * p.stock), 0).toLocaleString()}`} trend="+12%" isPositive={true} />
        <KpiCard title={t('lowStockItems')} value={products.filter(p => p.stock <= 5).length.toString()} trend="-2" isPositive={true} />
        <KpiCard title={t('activeWarehouses')} value="3" trend="0%" isPositive={true} />
      </div>

      {/* Low Stock Alerts */}
      {products.filter(p => p.stock <= 5).length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center gap-4 animate-pulse">
          <div className="w-12 h-12 bg-rose-100 rounded-full flex items-center justify-center text-rose-600 shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-bold text-rose-900">{t('lowStockAlert')}</h4>
            <p className="text-xs text-rose-700">{t('lowStockAlertDesc', { count: products.filter(p => p.stock <= 5).length })}</p>
          </div>
          <button onClick={() => setActiveSubTab('stock')} className="px-4 py-2 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-700 transition-all">
            {t('viewItems')}
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex border-b border-slate-200">
          <button onClick={() => setActiveSubTab('stock')} className={`px-6 py-4 text-sm font-bold transition-all ${activeSubTab === 'stock' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50/30' : 'text-slate-500 hover:bg-slate-50'}`}>
            {t('stockLevels')}
          </button>
          <button onClick={() => setActiveSubTab('batches')} className={`px-6 py-4 text-sm font-bold transition-all ${activeSubTab === 'batches' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50/30' : 'text-slate-500 hover:bg-slate-50'}`}>
            {t('batches')}
          </button>
          <button id="inventory-tab-raw" onClick={() => setActiveSubTab('raw')} className={`px-6 py-4 text-sm font-bold transition-all ${activeSubTab === 'raw' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50/30' : 'text-slate-500 hover:bg-slate-50'}`}>
            {t('rawMaterials')}
          </button>
        </div>

        <div className="p-6">
          {activeSubTab === 'stock' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-100">
                    <th className="pb-4 font-bold uppercase tracking-wider text-xs text-center">No.</th>
                    <th className="pb-4 font-bold uppercase tracking-wider text-xs">{t('product')}</th>
                    <th className="pb-4 font-bold uppercase tracking-wider text-xs">{t('sku')}</th>
                    <th className="pb-4 font-bold uppercase tracking-wider text-xs">{t('category')}</th>
                    <th className="pb-4 font-bold uppercase tracking-wider text-xs">{t('stock')}</th>
                    <th className="pb-4 font-bold uppercase tracking-wider text-xs">{t('status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {products.map((p, index) => (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-4 text-center text-slate-400 font-mono text-xs">{index + 1}</td>
                      <td className="py-4 font-bold text-slate-900">{p.name}</td>
                      <td className="py-4 font-mono text-slate-500">{p.sku}</td>
                      <td className="py-4 text-slate-600">{p.category}</td>
                      <td className="py-4 font-bold">{p.stock}</td>
                      <td className="py-4">
                        <StatusBadge status={p.stock <= 5 ? 'Low Stock' : 'Active'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeSubTab === 'batches' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button onClick={() => handlePrintBatchLabels()} className="text-indigo-600 text-sm font-bold flex items-center gap-2 hover:underline">
                  <Printer className="w-4 h-4" /> {t('printBatchLabels')}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-slate-500 border-b border-slate-100">
                      <th className="pb-4 font-bold uppercase tracking-wider text-xs text-center">No.</th>
                      <th className="pb-4 font-bold uppercase tracking-wider text-xs">{t('batchNumber')}</th>
                      <th className="pb-4 font-bold uppercase tracking-wider text-xs">{t('product')}</th>
                      <th className="pb-4 font-bold uppercase tracking-wider text-xs">{t('quantity')}</th>
                      <th className="pb-4 font-bold uppercase tracking-wider text-xs">{t('expiryDate')}</th>
                      <th className="pb-4 font-bold uppercase tracking-wider text-xs">{t('status')}</th>
                      <th className="pb-4 font-bold uppercase tracking-wider text-xs text-right">{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {batches.map((b, index) => (
                      <tr key={b.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-4 text-center text-slate-400 font-mono text-xs">{index + 1}</td>
                        <td className="py-4 font-mono font-bold text-indigo-600">{b.batchNumber}</td>
                        <td className="py-4 text-slate-900">{products.find(p => p.id === b.productId)?.name || 'Unknown'}</td>
                        <td className="py-4 font-bold">{b.quantity}</td>
                        <td className="py-4 text-slate-600">{b.expiryDate}</td>
                        <td className="py-4">
                          <StatusBadge status={b.status} />
                        </td>
                        <td className="py-4 text-right">
                          <div className="flex justify-end gap-2">
                            <button onClick={() => { setBatchForm(b); setIsAddBatchModalOpen(true); }} className="p-1 text-slate-400 hover:text-indigo-600"><Edit className="w-4 h-4" /></button>
                            <button onClick={() => deleteBatch(b.id)} className="p-1 text-slate-400 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeSubTab === 'raw' && (
            <div className="space-y-6">
              <div className="flex justify-end">
                <button onClick={() => handlePrintRawMaterialLabels()} className="text-indigo-600 text-sm font-bold flex items-center gap-2 hover:underline">
                  <Printer className="w-4 h-4" /> {t('printRawLabels')}
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {rawMaterials.map(r => (
                  <div id={`raw-material-card-${r.id}`} key={r.id} className="p-4 border border-slate-100 rounded-xl bg-slate-50/50 group relative">
                    <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button id={`raw-material-edit-${r.id}`} onClick={() => { setRawForm(r); setIsAddRawModalOpen(true); }} className="p-1 text-slate-400 hover:text-indigo-600"><Edit className="w-4 h-4" /></button>
                      <button id={`raw-material-delete-${r.id}`} onClick={() => deleteRawMaterial(r.id)} className="p-1 text-slate-400 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
                    </div>
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h4 className="font-bold text-slate-900">{r.name}</h4>
                        <p className="text-xs text-slate-500">{r.stock} {r.unit} {t('inStock')}</p>
                      </div>
                      {r.stock <= r.minStock && (
                        <div className="flex items-center gap-1 text-rose-600 bg-rose-50 px-2 py-1 rounded text-[10px] font-bold">
                          <AlertTriangle className="w-3 h-3" /> {t('lowStock')}
                        </div>
                      )}
                    </div>
                    <ProgressBar 
                      label={t('stockCapacity')} 
                      value={Math.min(100, (r.stock / (r.minStock * 5)) * 100)} 
                      color={r.stock <= r.minStock ? 'bg-rose-500' : 'bg-indigo-600'} 
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Adjustment Modal */}
      {isAdjustmentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6">
            <h3 className="text-xl font-bold text-slate-900 mb-4">{t('adjustStock')}</h3>
            <form onSubmit={handleAdjustment} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('product')}</label>
                <select 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  value={adjustmentForm.productId}
                  onChange={e => setAdjustmentForm({...adjustmentForm, productId: e.target.value})}
                  required
                >
                  <option value="">{t('selectProduct')}</option>
                  {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('quantityAdjustment')}</label>
                <input 
                  type="number" 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  value={adjustmentForm.quantity}
                  onChange={e => setAdjustmentForm({...adjustmentForm, quantity: parseInt(e.target.value)})}
                  required
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setIsAdjustmentModalOpen(false)} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all">{t('cancel')}</button>
                <button type="submit" className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all">{t('confirm')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Batch Modal */}
      {isAddBatchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6">
            <h3 className="text-xl font-bold text-slate-900 mb-4">{batchForm.id ? t('editBatch') : t('addBatch')}</h3>
            <form onSubmit={handleAddBatchSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('product')}</label>
                <select 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  value={batchForm.productId}
                  onChange={e => setBatchForm({...batchForm, productId: e.target.value})}
                  required
                >
                  <option value="">{t('selectProduct')}</option>
                  {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('batchNumber')}</label>
                <input 
                  type="text" 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  value={batchForm.batchNumber}
                  onChange={e => setBatchForm({...batchForm, batchNumber: e.target.value})}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('quantity')}</label>
                  <input 
                    type="number" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    value={batchForm.quantity}
                    onChange={e => setBatchForm({...batchForm, quantity: parseInt(e.target.value)})}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('expiryDate')}</label>
                  <input 
                    type="date" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    value={batchForm.expiryDate}
                    onChange={e => setBatchForm({...batchForm, expiryDate: e.target.value})}
                    required
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setIsAddBatchModalOpen(false)} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all">{t('cancel')}</button>
                <button type="submit" className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all">{t('save')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Raw Material Modal */}
      {isAddRawModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6">
            <h3 className="text-xl font-bold text-slate-900 mb-4">{rawForm.id ? t('editRawMaterial') : t('addRawMaterial')}</h3>
            <form onSubmit={handleAddRawSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('name')}</label>
                <input 
                  type="text" 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  value={rawForm.name}
                  onChange={e => setRawForm({...rawForm, name: e.target.value})}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('unit')}</label>
                  <input 
                    type="text" 
                    placeholder="pcs, kg, meters"
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    value={rawForm.unit}
                    onChange={e => setRawForm({...rawForm, unit: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('stock')}</label>
                  <input 
                    type="number" 
                    className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                    value={rawForm.stock}
                    onChange={e => setRawForm({...rawForm, stock: parseInt(e.target.value)})}
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{t('minStock')}</label>
                <input 
                  type="number" 
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  value={rawForm.minStock}
                  onChange={e => setRawForm({...rawForm, minStock: parseInt(e.target.value)})}
                  required
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setIsAddRawModalOpen(false)} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all">{t('cancel')}</button>
                <button type="submit" className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all">{t('save')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Hidden Labels for Printing */}
      <div className="hidden">
        <div ref={printBatchLabelsRef} className="p-4 grid grid-cols-2 gap-4">
          {batches.map(b => (
            <div key={b.id} className="border border-black p-4 text-center font-mono">
              <h4 className="font-bold text-lg">{products.find(p => p.id === b.productId)?.name}</h4>
              <p className="text-sm">{t('batch')}: {b.batchNumber}</p>
              <p className="text-sm">{t('expiry')}: {b.expiryDate}</p>
              <div className="mt-2 flex justify-center">
                <Barcode value={b.batchNumber} width={1} height={40} fontSize={10} />
              </div>
            </div>
          ))}
        </div>
        <div ref={printRawMaterialLabelsRef} className="p-4 grid grid-cols-2 gap-4">
          {rawMaterials.map(r => (
            <div key={r.id} className="border border-black p-4 text-center font-mono">
              <h4 className="font-bold text-lg">{r.name}</h4>
              <p className="text-sm">{t('unit')}: {r.unit}</p>
              <div className="mt-2 flex justify-center">
                <Barcode value={r.id} width={1} height={40} fontSize={10} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

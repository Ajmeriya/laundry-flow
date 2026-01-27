import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Package, Clock, CheckCircle, Truck, Star, MapPin, Phone, Edit2, AlertTriangle, XCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useOrders } from '../contexts/OrderContext';
import ImageModal from '../components/ImageModal';
import { normalizeImageSrc } from '../utils/imageHelpers';

const OrderTracking = () => {
  const { user } = useAuth();
  const { getOrdersByCustomer, updateOrder } = useOrders();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrderImages, setSelectedOrderImages] = useState([]);
  const [selectedOrderInfo, setSelectedOrderInfo] = useState({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [expandedOrders, setExpandedOrders] = useState({});
  const [imageIndexByOrder, setImageIndexByOrder] = useState({});

  // Safely get user orders with error handling
  const userOrders = useMemo(() => {
    try {
      if (!user || !user.id) return [];
      const orders = getOrdersByCustomer(user.id) || [];
      return orders.filter(order => order && (order.orderId || order.id));
    } catch (err) {
      console.error('Error getting user orders:', err);
      return [];
    }
  }, [user?.id, getOrdersByCustomer]);

  // Safely filter orders with null checks
  const filteredOrders = useMemo(() => {
    if (!searchQuery.trim()) {
      return [...userOrders].sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : a.id ? (typeof a.id === 'number' ? a.id : 0) : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : b.id ? (typeof b.id === 'number' ? b.id : 0) : 0;
        return dateB - dateA; // Descending (newest first)
      });
    }
    
    try {
      const filtered = userOrders.filter(order => {
        if (!order) return false;
        const orderId = (order.orderId || order.id || '').toString().toLowerCase();
        const status = (order.status || '').toString().toLowerCase();
        const query = searchQuery.toLowerCase();
        return orderId.includes(query) || status.includes(query);
      });
      // Sort filtered results in descending order
      return filtered.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : a.id ? (typeof a.id === 'number' ? a.id : 0) : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : b.id ? (typeof b.id === 'number' ? b.id : 0) : 0;
        return dateB - dateA;
      });
    } catch (err) {
      console.error('Error filtering orders:', err);
      return userOrders;
    }
  }, [userOrders, searchQuery]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'confirmed': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'processing': return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'ready': return 'bg-green-100 text-green-800 border-green-200';
      case 'delivered': return 'bg-gray-100 text-gray-800 border-gray-200';
      case 'completed': return 'bg-green-100 text-green-800 border-green-200';
      case 'lost': return 'bg-red-100 text-red-800 border-red-200';
      case 'found': return 'bg-green-100 text-green-800 border-green-200';
      case 'not_found': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'pending': return <Clock className="h-5 w-5" />;
      case 'confirmed': return <CheckCircle className="h-5 w-5" />;
      case 'processing': return <Package className="h-5 w-5" />;
      case 'ready': return <CheckCircle className="h-5 w-5" />;
      case 'delivered': return <Truck className="h-5 w-5" />;
      case 'completed': return <Star className="h-5 w-5" />;
      case 'lost': return <AlertTriangle className="h-5 w-5" />;
      case 'found': return <CheckCircle className="h-5 w-5" />;
      case 'not_found': return <XCircle className="h-5 w-5" />;
      default: return <Package className="h-5 w-5" />;
    }
  };

  const isLostOrder = (status) => {
    return ['lost', 'found', 'not_found'].includes(status);
  };

  const getStatusSteps = (currentStatus) => {
    // Lost orders have their own tracking flow
    if (isLostOrder(currentStatus)) {
      const lostSteps = [
        { id: 'lost', name: 'Reported Lost', description: 'Items have been reported as lost' },
        { id: 'found', name: 'Found', description: 'Lost items have been found' },
        { id: 'not_found', name: 'Not Found', description: 'Items could not be found' }
      ];

      if (currentStatus === 'lost') {
        return [
          { ...lostSteps[0], isCompleted: true, isCurrent: true },
          { ...lostSteps[1], isCompleted: false, isCurrent: false },
          { ...lostSteps[2], isCompleted: false, isCurrent: false }
        ];
      } else if (currentStatus === 'found') {
        return [
          { ...lostSteps[0], isCompleted: true, isCurrent: false },
          { ...lostSteps[1], isCompleted: true, isCurrent: true },
        ];
      } else if (currentStatus === 'not_found') {
        return [
          { ...lostSteps[0], isCompleted: true, isCurrent: false },
          { ...lostSteps[2], isCompleted: true, isCurrent: true },
        ];
      }
    }

    const steps = [
      { id: 'pending', name: 'Order Placed', description: 'Your order has been received' },
      { id: 'confirmed', name: 'Confirmed', description: 'Order confirmed by shop' },
      { id: 'processing', name: 'Processing', description: 'Your clothes are being cleaned' },
      { id: 'ready', name: 'Ready', description: 'Your order is ready for pickup/delivery' },
      { id: 'delivered', name: 'Delivered', description: 'Order has been delivered' }
    ];

    const currentStepIndex = steps.findIndex(step => step.id === currentStatus);

    return steps.map((step, index) => ({
      ...step,
      isCompleted: index <= currentStepIndex,
      isCurrent: index === currentStepIndex
    }));
  };

  const getEstimatedTime = (status) => {
    switch (status) {
      case 'pending': return '2-4 hours';
      case 'confirmed': return '1-2 days';
      case 'processing': return '12-24 hours';
      case 'ready': return 'Ready now';
      case 'delivered': return 'Completed';
      case 'lost': return 'Under investigation';
      case 'found': return 'Items recovered';
      case 'not_found': return 'Items not recovered';
      default: return 'Calculating...';
    }
  };

  const toggleOrderProgress = (orderId) => {
    setExpandedOrders((prev) => ({
      ...prev,
      [orderId]: !prev[orderId]
    }));
  };

  const renderStatusSteps = (stepsToRender, status) => {
    const isLost = isLostOrder(status);
    const activeColor = isLost ? 'bg-red-600' : 'bg-blue-600';
    const activeTextColor = isLost ? 'text-red-600' : 'text-blue-600';
    const activeBorderColor = isLost ? 'border-red-600' : 'border-blue-600';
    const activeBgLight = isLost ? 'bg-red-100' : 'bg-blue-100';

    // For found status, use green for the final step
    const getStepColors = (step) => {
      if (step.id === 'found' && step.isCompleted) {
        return { bg: 'bg-green-600', text: 'text-green-600', line: 'bg-green-600' };
      }
      if (step.id === 'not_found' && step.isCompleted) {
        return { bg: 'bg-red-600', text: 'text-red-600', line: 'bg-red-600' };
      }
      return { bg: activeColor, text: activeTextColor, line: activeColor };
    };

    return (
    <div className="relative">
      {stepsToRender.map((step, index) => {
        const stepColors = getStepColors(step);
        return (
        <div key={step.id} className="flex items-start space-x-3 sm:space-x-4 pb-5 sm:pb-8 last:pb-0">
          <div className="flex-shrink-0">
            <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center ${
              step.isCompleted
                ? `${stepColors.bg} text-white`
                : step.isCurrent
                ? `${activeBgLight} ${activeTextColor} border-2 ${activeBorderColor}`
                : 'bg-gray-100 text-gray-400'
            }`}>
              {step.isCompleted ? (
                step.id === 'not_found' ? <XCircle className="h-4 w-4 sm:h-5 sm:w-5" /> : <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5" />
              ) : (
                getStatusIcon(step.id)
              )}
            </div>

            {index < stepsToRender.length - 1 && (
              <div className={`w-0.5 h-8 sm:h-12 mx-auto mt-1.5 sm:mt-2 ${
                step.isCompleted ? stepColors.line : 'bg-gray-300'
              }`} />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <div>
                <h4 className={`font-medium text-sm sm:text-base ${
                  step.isCurrent ? activeTextColor : step.isCompleted ? 'text-gray-900' : 'text-gray-500'
                }`}>
                  {step.name}
                </h4>
                <p className="text-xs sm:text-sm text-gray-600 mt-0.5 sm:mt-1">{step.description}</p>
              </div>

              {step.isCurrent && (
                <div className="text-right">
                  <div className={`text-xs sm:text-sm font-medium ${activeTextColor}`}>
                    {isLost ? '' : 'ETA: '}{getEstimatedTime(status)}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        );
      })}
    </div>
    );
  };

  const getOrderImageEntries = (order) => {
    if (!order.items || !Array.isArray(order.items)) {
      return [];
    }
    const toArray = (photos) => {
      if (!photos) return [];
      if (Array.isArray(photos)) return photos;
      if (typeof photos === 'string') {
        const trimmed = photos.trim();
        // Try JSON array string first
        if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
          try {
            const parsed = JSON.parse(trimmed);
            return Array.isArray(parsed) ? parsed : [];
          } catch (err) {
            // fall back to splitting
          }
        }
        // Split on comma or newline for legacy formats
        return trimmed
          .split(/[,\n]/)
          .map(p => p.replace(/[\[\]"]+/g, '').trim())
          .filter(Boolean);
      }
      return [];
    };

    const allEntries = [];
    order.items.forEach(item => {
      const services = Array.isArray(item?.services) ? item.services : Array.isArray(order?.services) ? order.services : [];
      const completedServices = Array.isArray(item?.completedServices) ? item.completedServices : [];
      toArray(item.photos).forEach(photo => {
        const normalized = normalizeImageSrc(photo);
        if (normalized) {
          allEntries.push({
            src: normalized,
            itemType: item?.type || 'Item',
            services,
            completedServices
          });
        }
      });
    });

    return allEntries;
  };

  const setOrderImageIndex = (orderId, nextIndex) => {
    setImageIndexByOrder((prev) => ({
      ...prev,
      [orderId]: nextIndex
    }));
  };

  const handleSeeMoreImages = (order, orderImageEntries) => {
    setSelectedOrderImages(orderImageEntries.map((entry) => entry.src));
    setSelectedOrderInfo({
      orderId: order.orderId,
      status: order.status,
      totalAmount: order.totalAmount
    });
    setIsModalOpen(true);
  };

  // Add error boundary
  if (!user) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center py-12">
          <p className="text-gray-600">Please log in to track your orders</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Track Your Orders</h1>
        <p className="text-gray-600">Monitor the status of your laundry orders in real-time</p>
      </div>

      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search by order ID or status..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      {filteredOrders.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {filteredOrders.map((order, index) => {
            const orderImageEntries = getOrderImageEntries(order);
            const orderKey = order.orderId || order.id || `order-${index}`;
            const steps = getStatusSteps(order.status || 'pending');
            const isExpanded = !!expandedOrders[orderKey];
            const collapsedSteps = steps.slice(0, 2);
            const currentIndex = imageIndexByOrder[orderKey] || 0;
            const hasImages = orderImageEntries.length > 0;
            const safeIndex = hasImages ? Math.min(currentIndex, orderImageEntries.length - 1) : 0;
            const currentEntry = hasImages ? orderImageEntries[safeIndex] : null;
            const services = currentEntry?.services || [];
            const completedServices = currentEntry?.completedServices || [];
            const orderIsLost = isLostOrder(order.status);

            const formatStatusLabel = (status) => {
              if (status === 'not_found') return 'Not Found';
              return (status || 'pending').charAt(0).toUpperCase() + (status || 'pending').slice(1);
            };
            
            return (
            <div key={orderKey} className={`bg-white rounded-2xl shadow-lg border ${orderIsLost ? 'border-red-200' : 'border-gray-100'} overflow-hidden`}>

              <div className={`p-4 sm:p-6 ${orderIsLost ? 'bg-gradient-to-r from-red-50 to-orange-50' : 'bg-gradient-to-r from-blue-50 to-teal-50'} border-b border-gray-100`}>
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <div className="flex items-center space-x-4">
                    <div className={`px-4 py-2 rounded-full border flex items-center space-x-2 ${getStatusColor(order.status || 'pending')}`}>
                      {getStatusIcon(order.status || 'pending')}
                      <span className="font-medium">{formatStatusLabel(order.status)}</span>
                    </div>
                    <div className="text-sm text-gray-600">
                      {orderIsLost ? 'Lost Report' : 'Order'} #{(order.orderId || order.id || 'N/A').toString().slice(-8).toUpperCase()}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-2xl font-bold text-gray-900">₹{order.totalAmount || 0}</div>
                    <div className="text-sm text-gray-600">
                      {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : 'N/A'}
                    </div>
                    {(order.status === 'pending' || !order.status) && (
                      <button
                        onClick={() => {
                          const orderId = order.orderId || order.id;
                          if (orderId) {
                            navigate(`/create-order?edit=${orderId}`);
                          }
                        }}
                        className="mt-2 px-3 py-1 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 flex items-center gap-1"
                      >
                        <Edit2 className="h-4 w-4" />
                        Edit Order
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="font-medium text-gray-900 mb-2">Order Details</h3>
                    <div className="text-sm text-gray-600 space-y-1">
                      <div>
                        {(order.items || []).reduce((total, item) => total + (item?.quantity || 0), 0)} items
                      </div>
                      <div>Services: {(order.services || []).join(', ') || 'None'}</div>
                      {order.estimatedDelivery && (
                        <div>
                          Est. delivery: {new Date(order.estimatedDelivery).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-medium text-gray-900 mb-2">Contact Info</h3>
                    <div className="text-sm text-gray-600 space-y-1">
                      <div className="flex items-center space-x-2">
                        <MapPin className="h-4 w-4" />
                        <span>{order.deliveryAddress || 'N/A'}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Phone className="h-4 w-4" />
                        <span>{order.phoneNumber || 'N/A'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-6">
                <h3 className="font-medium text-gray-900 mb-3 sm:mb-4">Items in this order</h3>

                {/* Clothing Images Grid */}
                {hasImages ? (
                  <div className="mb-4 sm:mb-6">
                    <div className="relative w-full h-40 sm:h-56 rounded-lg overflow-hidden bg-gray-100">
                      <img
                        src={currentEntry.src}
                        alt={currentEntry.itemType}
                        className="w-full h-full object-cover"
                      />

                      {orderImageEntries.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const next = (safeIndex - 1 + orderImageEntries.length) % orderImageEntries.length;
                              setOrderImageIndex(orderKey, next);
                            }}
                            className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/95 hover:bg-white text-gray-800 rounded-full w-10 h-10 flex items-center justify-center shadow-lg ring-1 ring-black/10"
                            aria-label="Previous photo"
                          >
                            <span className="text-lg leading-none">‹</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = (safeIndex + 1) % orderImageEntries.length;
                              setOrderImageIndex(orderKey, next);
                            }}
                            className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/95 hover:bg-white text-gray-800 rounded-full w-10 h-10 flex items-center justify-center shadow-lg ring-1 ring-black/10"
                            aria-label="Next photo"
                          >
                            <span className="text-lg leading-none">›</span>
                          </button>
                        </>
                      )}

                      <div className="absolute bottom-2 right-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded-full">
                        {safeIndex + 1} / {orderImageEntries.length}
                      </div>
                    </div>

                    <div className="mt-3">
                      <div className="text-sm font-medium text-gray-900">
                        {currentEntry.itemType}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {services.length > 0 ? (
                          services.map((service, sIdx) => {
                            const isCompleted = completedServices.includes(service);
                            return (
                              <span
                                key={`${service}-${sIdx}`}
                                className={`px-2 py-1 rounded-full text-xs font-medium border ${
                                  isCompleted
                                    ? 'bg-green-100 text-green-800 border-green-200'
                                    : 'bg-blue-100 text-blue-800 border-blue-200'
                                }`}
                              >
                                {service}
                              </span>
                            );
                          })
                        ) : (
                          <span className="text-xs text-gray-500">Services: None</span>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mb-4 sm:mb-6">
                    <div className="w-full h-32 sm:h-48 rounded-lg bg-gray-100 flex items-center justify-center text-sm text-gray-500">
                      No images available
                    </div>
                  </div>
                )}

                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3 mb-4 sm:mb-6">
                  {(order.items || []).length > 0 ? (
                    order.items.map((item, idx) => (
                      <div key={item?.id || idx} className="bg-gray-50 p-2 sm:p-3 rounded-lg">
                        <div className="flex justify-between items-center">
                          <span className="font-medium text-gray-900 text-sm sm:text-base">{item?.type || 'Unknown'}</span>
                          <span className="text-xs sm:text-sm text-gray-600">× {item?.quantity || 0}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-gray-500 text-sm">No items in this order</div>
                  )}
                </div>

                <h3 className="font-medium text-gray-900 mb-3 sm:mb-4">{orderIsLost ? 'Lost Item Status' : 'Order Progress'}</h3>
                <div className="sm:hidden">
                  {renderStatusSteps(isExpanded ? steps : collapsedSteps, order.status || 'pending')}
                  {steps.length > 2 && (
                    <button
                      type="button"
                      onClick={() => toggleOrderProgress(orderKey)}
                      className="mt-2 text-sm font-medium text-blue-600 hover:text-blue-700"
                    >
                      {isExpanded ? 'Show fewer steps' : `Show all ${steps.length} steps`}
                    </button>
                  )}
                </div>
                <div className="hidden sm:block">
                  {renderStatusSteps(steps, order.status || 'pending')}
                </div>
              </div>

              <div className="px-4 sm:px-6 pb-4 sm:pb-6">
                {/* Removed items section - now appears above progress */}
              </div>
            </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-12">
          <Package className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-medium text-gray-900 mb-2">
            {searchQuery ? 'No matching orders found' : 'No orders to track'}
          </h3>

          <p className="text-gray-600 mb-6">
            {searchQuery
              ? 'Try adjusting your search terms'
              : 'Create your first order to start tracking'}
          </p>

          {!searchQuery && (
            <button
              onClick={() => (window.location.href = '/create-order')}
              className="bg-gradient-to-r from-blue-600 to-teal-600 text-white px-6 py-3 rounded-lg font-medium hover:from-blue-700 hover:to-teal-700 transition-all transform hover:scale-105"
            >
              Create Your First Order
            </button>
          )}
        </div>
      )}

    </div>
  );
};

export default OrderTracking;
// update 29

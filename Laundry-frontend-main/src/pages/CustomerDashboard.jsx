import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Plus, Package, Clock, CheckCircle, Truck, CreditCard, Edit2, AlertTriangle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useOrders } from '../contexts/OrderContext';
import ImageModal from '../components/ImageModal';
import SingleImageModal from '../components/SingleImageModal';
import { normalizeImageSrc } from '../utils/imageHelpers';

const CustomerDashboard = () => {
  const { user } = useAuth();
  const { getOrdersByCustomer, fetchOrders } = useOrders();
  const navigate = useNavigate();
  const location = useLocation();
  const [isLoadingOrders, setIsLoadingOrders] = React.useState(true);
  const [selectedOrderImages, setSelectedOrderImages] = React.useState([]);
  const [selectedOrderInfo, setSelectedOrderInfo] = React.useState({});
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [imageIndexByOrder, setImageIndexByOrder] = React.useState({});
  const [isSingleImageModalOpen, setIsSingleImageModalOpen] = React.useState(false);
  const [singleImageModalImages, setSingleImageModalImages] = React.useState([]);
  const [singleImageModalIndex, setSingleImageModalIndex] = React.useState(0);

  // Redirect to login if user is not authenticated
  React.useEffect(() => {
    if (!user) {
      navigate('/login');
    }
  }, [user, navigate]);

  // Fetch orders when user is available, component mounts, or location changes (e.g., after creating order)
  React.useEffect(() => {
    if (user && user.id) {
      setIsLoadingOrders(true);
      console.log('CustomerDashboard: Fetching orders for user:', user);
      
      // Use the primary customer ID (prefer backend ID, fallback to frontendId)
      const customerId = user.id || user.backendId || user.frontendId;
      console.log('CustomerDashboard: Fetching orders with customerId:', customerId);
      
      // Fetch only once with the primary ID
      fetchOrders(customerId)
        .then(orders => {
          console.log('CustomerDashboard: Fetched orders:', orders);
        })
        .catch(err => {
          console.error('Error fetching orders:', err);
        })
        .finally(() => {
          setIsLoadingOrders(false);
        });
    } else {
      setIsLoadingOrders(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, location.pathname]); // Only refetch when user.id changes OR when navigating to this page

  // Show loading state while user is being determined
  if (!user) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Safely get orders with error handling and deduplication
  let userOrders = [];
  try {
    // Use the primary customer ID (prefer backend ID, fallback to frontendId)
    const customerId = user.id || user.backendId || user.frontendId;
    
    console.log('CustomerDashboard: Getting orders for customerId:', customerId);
    
    if (customerId) {
      const allOrders = getOrdersByCustomer(customerId) || [];
      
      // Deduplicate orders by orderId or id
      const orderMap = new Map();
      allOrders.forEach(order => {
        const id = order.orderId || order.id;
        if (id) {
          const idStr = String(id);
          // Keep the most recent version if duplicate exists
          if (!orderMap.has(idStr) || (order.createdAt && orderMap.get(idStr).createdAt < order.createdAt)) {
            orderMap.set(idStr, order);
          }
        }
      });
      
      userOrders = Array.from(orderMap.values());
      console.log(`CustomerDashboard: Found ${userOrders.length} unique orders (deduplicated from ${allOrders.length})`);
    }
  } catch (error) {
    console.error('Error getting orders:', error);
    userOrders = [];
  }

  // Sort orders by date (newest first) and get the 3 most recent
  const recentOrders = React.useMemo(() => {
    return [...userOrders]
      .sort((a, b) => {
        // Get creation dates - prioritize createdAt, then orderDate, then id as fallback
        const dateA = a.createdAt 
          ? new Date(a.createdAt).getTime()
          : a.orderDate 
            ? new Date(a.orderDate).getTime()
            : a.id 
              ? (typeof a.id === 'number' ? a.id : 0)
              : 0;
        const dateB = b.createdAt 
          ? new Date(b.createdAt).getTime()
          : b.orderDate 
            ? new Date(b.orderDate).getTime()
            : b.id 
              ? (typeof b.id === 'number' ? b.id : 0)
              : 0;
        // Sort descending (newest first)
        return dateB - dateA;
      })
      .slice(0, 3);
  }, [userOrders]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'confirmed': return 'bg-blue-100 text-blue-800';
      case 'processing': return 'bg-purple-100 text-purple-800';
      case 'ready': return 'bg-green-100 text-green-800';
      case 'delivered': return 'bg-gray-100 text-gray-800';
      case 'lost': return 'bg-red-100 text-red-800';
      case 'found': return 'bg-green-100 text-green-800';
      case 'not_found': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'pending': return <Clock className="h-4 w-4" />;
      case 'confirmed': return <CheckCircle className="h-4 w-4" />;
      case 'processing': return <Package className="h-4 w-4" />;
      case 'ready': return <CheckCircle className="h-4 w-4" />;
      case 'delivered': return <Truck className="h-4 w-4" />;
      case 'lost': return <AlertTriangle className="h-4 w-4" />;
      case 'found': return <CheckCircle className="h-4 w-4" />;
      case 'not_found': return <AlertTriangle className="h-4 w-4" />;
      default: return <Package className="h-4 w-4" />;
    }
  };

  // Function to get all images from an order with item information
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
      const services = Array.isArray(item?.services) ? item.services : [];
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

  // Function to get all images from an order (for backward compatibility)
  const getAllOrderImages = (order) => {
    return getOrderImageEntries(order).map(entry => entry.src);
  };

  const setOrderImageIndex = (orderId, nextIndex) => {
    setImageIndexByOrder((prev) => ({
      ...prev,
      [orderId]: nextIndex
    }));
  };

  const handleSeeMoreImages = (order) => {
    const images = getAllOrderImages(order);
    setSelectedOrderImages(images);
    setSelectedOrderInfo({
      orderId: order.orderId,
      status: order.status,
      totalAmount: order.totalAmount
    });
    setIsModalOpen(true);
  };

  const handleImageClick = (order, imageIndex) => {
    const images = getAllOrderImages(order);
    if (images.length > 0) {
      setSingleImageModalImages(images);
      setSingleImageModalIndex(imageIndex);
      setIsSingleImageModalOpen(true);
    }
  };


  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

      {/* Welcome Section */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Welcome back, {user?.name || 'User'}!
        </h1>
        <p className="text-gray-600">
          Manage your laundry orders and track your deliveries
        </p>
      </div>

      {/* Quick Actions */}
      <div className="grid md:grid-cols-3 gap-6 mb-8">
        <Link
          to="/create-order"
          className="bg-gradient-to-r from-blue-600 to-teal-600 text-white p-6 rounded-2xl shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold mb-2">New Order</h3>
              <p className="text-blue-100">Start a new laundry order</p>
            </div>
            <Plus className="h-8 w-8" />
          </div>
        </Link>

        <Link
          to="/track-order"
          className="bg-white p-6 rounded-2xl shadow-lg hover:shadow-xl transition-all transform hover:scale-105 border border-gray-100"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold mb-2 text-gray-900">Track Orders</h3>
              <p className="text-gray-600">Monitor your order status</p>
            </div>
            <Package className="h-8 w-8 text-blue-600" />
          </div>
        </Link>

        <div className="bg-white p-6 rounded-2xl shadow-lg border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold mb-2 text-gray-900">Total Orders</h3>
              <p className="text-2xl font-bold text-blue-600">{userOrders.length}</p>
            </div>
            <CheckCircle className="h-8 w-8 text-green-600" />
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100">
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">Recent Orders</h2>
            <Link
              to="/track-order"
              className="text-blue-600 hover:text-blue-700 font-medium"
            >
              View All
            </Link>
          </div>
        </div>

        <div className="p-6">
          {isLoadingOrders ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-4 text-gray-600">Loading orders...</p>
            </div>
          ) : recentOrders.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {recentOrders.map((order, index) => {
                const orderImageEntries = getOrderImageEntries(order);
                const orderImages = orderImageEntries.map(entry => entry.src);
                const orderKey = order.orderId || order.id || `order-${index}`;
                const currentIndex = imageIndexByOrder[orderKey] || 0;
                const hasImages = orderImageEntries.length > 0;
                const safeIndex = hasImages ? Math.min(currentIndex, orderImageEntries.length - 1) : 0;
                const currentImageEntry = hasImages ? orderImageEntries[safeIndex] : null;
                
                return (
                  <div
                    key={orderKey}
                    className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => {
                      const id = order.orderId || order.id;
                      if (id) {
                        navigate(`/order/${id}`);
                      }
                    }}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center space-x-3">
                        <div className={`px-3 py-1 rounded-full text-xs font-medium flex items-center space-x-1 ${getStatusColor(order.status)}`}>
                          {getStatusIcon(order.status)}
                          <span>{order.status === 'not_found' ? 'Not Found' : order.status?.charAt(0).toUpperCase() + order.status?.slice(1)}</span>
                        </div>
                        <span className="text-sm text-gray-600">#{String(order.orderId).slice(-6)}</span>
                      </div>

                      <div className="text-right">
                        <div className="font-semibold text-gray-900">${order.totalAmount || 0}</div>
                        <div className="text-sm text-gray-600">
                          {order.createdAt 
                            ? new Date(order.createdAt).toLocaleDateString() 
                            : order.orderDate 
                              ? new Date(order.orderDate).toLocaleDateString()
                              : 'N/A'}
                        </div>
                      </div>
                    </div>

                    {/* Single Image Carousel */}
                    {hasImages && currentImageEntry ? (
                      <div className="mb-4">
                        <div className="relative w-full h-40 sm:h-48 rounded-lg overflow-hidden bg-gray-100 cursor-pointer"
                             onClick={(e) => {
                               e.stopPropagation();
                               handleImageClick(order, safeIndex);
                             }}
                        >
                          <img
                            src={currentImageEntry.src}
                            alt="Order item"
                            className="w-full h-full object-cover"
                          />

                          {orderImageEntries.length > 1 && (
                            <>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const next = (safeIndex - 1 + orderImageEntries.length) % orderImageEntries.length;
                                  setOrderImageIndex(orderKey, next);
                                }}
                                className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/95 hover:bg-white text-gray-800 rounded-full w-10 h-10 flex items-center justify-center shadow-lg ring-1 ring-black/10 z-20"
                                aria-label="Previous photo"
                              >
                                <span className="text-lg leading-none">‹</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const next = (safeIndex + 1) % orderImageEntries.length;
                                  setOrderImageIndex(orderKey, next);
                                }}
                                className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/95 hover:bg-white text-gray-800 rounded-full w-10 h-10 flex items-center justify-center shadow-lg ring-1 ring-black/10 z-20"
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
                      </div>
                    ) : null}

                    {/* Services Display - Only for the current image's item */}
                    {currentImageEntry && currentImageEntry.services && currentImageEntry.services.length > 0 ? (
                      <div className="mb-4">
                        <h3 className="text-sm font-medium text-gray-900 mb-2">
                          {currentImageEntry.itemType}
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {currentImageEntry.services.map((service, sIdx) => {
                            const isCompleted = currentImageEntry.completedServices && currentImageEntry.completedServices.includes(service);
                            return (
                              <span
                                key={sIdx}
                                className={`inline-flex items-center gap-2 px-3 py-1.5 text-sm rounded-full font-medium border ${
                                  isCompleted
                                    ? 'bg-green-100 text-green-800 border-green-200'
                                    : 'bg-blue-100 text-blue-800 border-blue-200'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isCompleted}
                                  readOnly
                                  disabled={!isCompleted}
                                  className={`h-4 w-4 cursor-default ${
                                    isCompleted 
                                      ? 'accent-green-600' 
                                      : 'accent-blue-600 opacity-50'
                                  }`}
                                />
                                <span>{service}</span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}

                    <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                      {(order.status === 'pending' || !order.status) && (
                        <button
                          onClick={() => {
                            const orderId = order.orderId || order.id;
                            if (orderId) {
                              navigate(`/create-order?edit=${orderId}`);
                            }
                          }}
                          className="flex items-center space-x-1 bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-xs font-medium hover:bg-blue-200 transition-colors"
                        >
                          <Edit2 className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                      )}
                      
                      {order.paymentStatus === 'pending' && (
                        <Link
                          to={`/payment/${order.orderId}`}
                          className="flex items-center space-x-1 bg-orange-100 text-orange-800 px-3 py-1 rounded-full text-xs font-medium hover:bg-orange-200 transition-colors"
                        >
                          <CreditCard className="h-3 w-3" />
                          <span>Pay Now</span>
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12">
              <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No orders yet</h3>
              <p className="text-gray-600 mb-6">
                Start your first laundry order and experience our premium service
              </p>
              <Link
                to="/create-order"
                className="bg-gradient-to-r from-blue-600 to-teal-600 text-white px-6 py-3 rounded-lg font-medium hover:from-blue-700 hover:to-teal-700 transition-all transform hover:scale-105"
              >
                Create First Order
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Image Modal */}
      <ImageModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        images={selectedOrderImages}
        orderInfo={selectedOrderInfo}
      />

      {/* Single Image Modal for Full-Size View */}
      <SingleImageModal
        isOpen={isSingleImageModalOpen}
        onClose={() => setIsSingleImageModalOpen(false)}
        images={singleImageModalImages}
        currentIndex={singleImageModalIndex}
        onIndexChange={setSingleImageModalIndex}
      />

    </div>
  );
};

export default CustomerDashboard;
// update 31

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { X, Loader2, Camera, Upload, Search, Trash2, Check } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useOrders } from '../contexts/OrderContext';
import { useShop } from '../contexts/ShopContext';
import { processImage, getShopsByCity, getCustomerClothesByType, uploadCustomerClothes } from '../utils/api';

const CreateOrder = () => {
  const { user } = useAuth();
  const { createOrder, getOrder, updateOrder, fetchOrders } = useOrders();
  const { getShopCategories, getCategoryPrice, getAllShops } = useShop();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editOrderId = searchParams.get('edit');
  const isEditMode = !!editOrderId;

  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [shopOwners, setShopOwners] = useState([]);
  const [filteredShops, setFilteredShops] = useState([]);
  const [loadingShopOwners, setLoadingShopOwners] = useState(false);
  const [availableCategories, setAvailableCategories] = useState([]);
  const [shopSearchQuery, setShopSearchQuery] = useState('');

  const [formData, setFormData] = useState({
    city: user?.city || '',
    selectedShopOwner: null,
    items: [], // { id, type, quantity, photos: [], services: [], basePrice, servicePrice, totalPrice }
    deliveryAddress: user?.address || '',
    phoneNumber: user?.phone || '',
    specialInstructions: '',
  });

  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [showEditServiceModal, setShowEditServiceModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null); // Item being edited
  const [editServices, setEditServices] = useState([]); // Services for editing
  const [selectedType, setSelectedType] = useState(null);
  const [pendingItem, setPendingItem] = useState(null); // { type, photos, basePrice }
  const [savedImagesByType, setSavedImagesByType] = useState({});
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageValidationError, setImageValidationError] = useState('');
  const [selectedPreviousPhotos, setSelectedPreviousPhotos] = useState([]); // Array of selected photo URLs

  const serviceOptions = [
    { id: 'washing', name: 'Washing', price: 50 },
    { id: 'ironing', name: 'Ironing', price: 30 },
    { id: 'dry-cleaning', name: 'Dry Cleaning', price: 80 },
    { id: 'stain-removal', name: 'Stain Removal', price: 40 }
  ];

  const fileToDataUrl = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  // Initialize city from user registration
  useEffect(() => {
    if (user?.city && !formData.city) {
      setFormData(prev => ({ ...prev, city: user.city }));
    }
  }, [user]);

  // Load order for editing if edit param exists
  useEffect(() => {
    const editOrderId = searchParams.get('edit');
    if (editOrderId && user) {
      const loadOrder = async () => {
        try {
          const order = await getOrder(editOrderId);
          if (order && (order.status === 'pending' || !order.status)) {
            setFormData({
              city: order.city || user.city || '',
              selectedShopOwner: order.shopOwnerId ? { id: order.shopOwnerId, name: order.shopOwnerName } : null,
              items: order.items || [],
              deliveryAddress: order.deliveryAddress || user.address || '',
              phoneNumber: order.phoneNumber || user.phone || '',
              specialInstructions: order.specialInstructions || '',
            });
          }
        } catch (err) {
          console.error('Error loading order for editing:', err);
        }
      };
      loadOrder();
    }
  }, [searchParams, user, getOrder]);

  // Fetch previously uploaded images
  useEffect(() => {
    const fetchSavedImages = async () => {
      if (!user?.id) return;
      try {
        const map = {};
        // Map UI category names to API type format
        const typeMapping = {
          'SHIRT': 'SHIRT',
          'PANT': 'PANT',
          'T-SHIRT': 'T_SHIRT',
          'T_SHIRT': 'T_SHIRT',
          'KURTI': 'KURTI',
          'SHORTS': 'SHORTS',
          'SARI': 'SARI',
          'JACKET': 'JACKET',
          'BEDSHEET': 'BEDSHEETS',
          'BEDSHEETS': 'BEDSHEETS',
          'BLANKET': 'BLANKET',
          'GIRLS TOPS': 'GIRLS_TOPS',
          'GIRLS_TOPS': 'GIRLS_TOPS',
          'OTHER': 'OTHER'
        };
        
        // Fetch all types
        const types = ['SHIRT', 'PANT', 'T_SHIRT', 'KURTI', 'SHORTS', 'SARI', 'JACKET', 'BEDSHEETS', 'BLANKET', 'GIRLS_TOPS', 'OTHER'];
        for (const type of types) {
          try {
            const data = await getCustomerClothesByType(user.id, type);
            // API returns photoUrl, not imageUrl
            const photos = data.map(cloth => cloth.photoUrl || cloth.imageUrl).filter(Boolean);
            if (photos.length > 0) {
              map[type] = photos;
            }
          } catch (err) {
            console.warn(`Could not load images for type ${type}:`, err);
            // Continue if one type fails
          }
        }
        setSavedImagesByType(map);
      } catch (err) {
        console.error('Could not load saved images:', err);
      }
    };
    fetchSavedImages();
  }, [user?.id]);

  // Fetch shop owners by city
  useEffect(() => {
    const fetchShopOwners = async () => {
      if (!formData.city || formData.city.trim() === '') {
        setShopOwners([]);
        setFilteredShops([]);
        return;
      }

      setLoadingShopOwners(true);
      try {
        const data = await getShopsByCity(formData.city);
        setShopOwners(data || []);
        setFilteredShops(data || []);
      } catch (err) {
        console.error('Could not load shop owners:', err);
        // Fallback to local shops
        const allShops = getAllShops();
        const cityShops = allShops.filter(shop => 
          shop.city && shop.city.toLowerCase() === formData.city.toLowerCase()
        );
        setShopOwners(cityShops);
        setFilteredShops(cityShops);
      } finally {
        setLoadingShopOwners(false);
      }
    };

    fetchShopOwners();
  }, [formData.city, getAllShops]);

  // Filter shops by search query
  useEffect(() => {
    if (!shopSearchQuery.trim()) {
      setFilteredShops(shopOwners);
      return;
    }
    const query = shopSearchQuery.toLowerCase();
    setFilteredShops(shopOwners.filter(shop => 
      shop.name?.toLowerCase().includes(query)
    ));
  }, [shopSearchQuery, shopOwners]);

  // Load categories when shop is selected
  useEffect(() => {
    if (formData.selectedShopOwner) {
      const categories = getShopCategories(formData.selectedShopOwner.id);
      setAvailableCategories(categories);
    } else {
      setAvailableCategories([]);
    }
  }, [formData.selectedShopOwner, getShopCategories]);

  // Get price for a category from selected shop
  const getItemPrice = useCallback((categoryName) => {
    if (!formData.selectedShopOwner) return 0;
    const price = getCategoryPrice(formData.selectedShopOwner.id, categoryName);
    return price || 0;
  }, [formData.selectedShopOwner, getCategoryPrice]);

  // Process image: validate, remove background, upload to Cloudinary
  const processAndUploadImage = async (file, itemType) => {
    setUploadingImage(true);
    setImageValidationError('');

    try {
      // Step 1: Process image (validation, background removal, compression) via Python service
      // The service will:
      // - Validate image matches the item type (e.g., shirt photo for shirt item)
      // - Remove background
      // - Add custom background
      // - Compress image
      // - Upload to Cloudinary
      const result = await processImage(file, itemType);
      
      if (!result.valid) {
        const errorMessage = result.error || result.message || `Image does not match the selected item type. Please upload a photo of ${itemType}.`;
        setImageValidationError(
          result.serviceUnavailable 
            ? `🔴 ${errorMessage}` 
            : `❌ ${errorMessage}`
        );
        setUploadingImage(false);
        // Don't clear error automatically - let user see it
        return null;
      }

      // Step 2: Upload to customer_cloth table if user is logged in
      // Upload regardless of whether processing service is available
      if (user && user.id) {
        try {
          // Upload customer clothes to database
          // Note: We upload the original file to customer_cloth table
          await uploadCustomerClothes(user.id, file, itemType);
          console.log(`Customer cloth uploaded for type: ${itemType}`);
          
          // Refresh saved images for this type
          const typeKey = itemType.toUpperCase().replace(/\s+/g, '_');
          const typeMap = {
            'T-SHIRT': 'T_SHIRT',
            'TSHIRT': 'T_SHIRT',
            'BEDSHEET': 'BEDSHEETS',
            'GIRLS TOPS': 'GIRLS_TOPS'
          };
          const apiType = typeMap[typeKey] || typeKey;
          
          try {
            const data = await getCustomerClothesByType(user.id, apiType);
            const photos = data.map(cloth => cloth.photoUrl || cloth.imageUrl).filter(Boolean);
            setSavedImagesByType(prev => ({
              ...prev,
              [apiType]: photos
            }));
          } catch (refreshErr) {
            console.warn('Failed to refresh saved images:', refreshErr);
          }
        } catch (uploadErr) {
          console.warn('Failed to upload customer cloth:', uploadErr);
          // Don't block the flow if customer cloth upload fails
        }
      }

      // Show warning if using local preview (service not running)
      if (result.isLocal) {
        setImageValidationError(
          '⚠️ Image processing service unavailable. Using local preview. ' +
          'Please start the Python image processing service for background removal and Cloudinary upload.'
        );
        // Clear warning after 5 seconds
        setTimeout(() => setImageValidationError(''), 5000);
      } else {
        // Success message (brief)
        setImageValidationError('✅ Image processed successfully!');
        setTimeout(() => setImageValidationError(''), 2000);
      }

      setUploadingImage(false);
      return result.imageUrl;

    } catch (err) {
      console.error('Image processing error:', err);
      // Don't provide fallback - require the service to be running
      setImageValidationError(
        '🔴 Image processing service unavailable. Please start the Python service at localhost:5001 to validate and process images.'
      );
      setUploadingImage(false);
      return null;
    }
  };

  // Refresh images for a specific type
  const refreshImagesForType = async (type) => {
    if (!user?.id || !type) return;
    
    try {
      // Normalize type name
      let typeKey = type.toUpperCase().trim().replace(/\s+/g, '_');
      const typeMap = {
        'T-SHIRT': 'T_SHIRT',
        'TSHIRT': 'T_SHIRT',
        'BEDSHEET': 'BEDSHEETS',
        'GIRLS TOPS': 'GIRLS_TOPS'
      };
      typeKey = typeMap[typeKey] || typeKey;
      
      const data = await getCustomerClothesByType(user.id, typeKey);
      const photos = data.map(cloth => cloth.photoUrl || cloth.imageUrl).filter(Boolean);
      setSavedImagesByType(prev => ({
        ...prev,
        [typeKey]: photos
      }));
    } catch (err) {
      console.warn(`Failed to refresh images for ${type}:`, err);
    }
  };

  // Open photo modal for a category
  const openPhotoModal = (type) => {
    if (!formData.selectedShopOwner) {
      alert('Please select a shop first');
      return;
    }
    setSelectedType(type);
    setShowPhotoModal(true);
    setImageValidationError('');
    setSelectedPreviousPhotos([]); // Clear previous selections
    // Refresh images for this type when modal opens
    refreshImagesForType(type);
  };

  // Handle photo selection from camera or gallery
  const handlePhotoUpload = async (event, type) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const uploadedUrls = [];
    let hasValidationError = false;
    
    for (const file of files) {
      const url = await processAndUploadImage(file, type);
      if (url) {
        uploadedUrls.push(url);
      } else {
        // Validation failed for this image
        hasValidationError = true;
        // Don't add invalid images, but continue processing other files
      }
    }

    // Only proceed if we have at least one valid image
    if (uploadedUrls.length > 0 && !hasValidationError) {
      handlePhotoSelection(type, uploadedUrls);
    } else if (uploadedUrls.length === 0 && hasValidationError) {
      // All images failed validation - error already shown
      // Don't proceed to service selection
    } else if (uploadedUrls.length > 0 && hasValidationError) {
      // Some images passed, some failed - proceed with valid ones
      handlePhotoSelection(type, uploadedUrls);
    }
  };

  // Handle photo selection - shows service selection modal
  const handlePhotoSelection = (type, photoUrls) => {
    if (!photoUrls || photoUrls.length === 0) {
      alert('Please select at least one photo');
      return;
    }

    const basePrice = getItemPrice(type);
    
    // Close photo modal and show service selection modal
    setShowPhotoModal(false);
    
    // Set pending item with photos
    setPendingItem({
      type,
      photos: photoUrls,
      basePrice,
      quantity: photoUrls.length
    });
    
    // Show service selection modal
    setShowServiceModal(true);
  };

  // Toggle selection of a previous photo
  const togglePreviousPhotoSelection = (photoUrl) => {
    setSelectedPreviousPhotos(prev => {
      if (prev.includes(photoUrl)) {
        // Deselect
        return prev.filter(url => url !== photoUrl);
      } else {
        // Select
        return [...prev, photoUrl];
      }
    });
  };

  // Handle confirming selection of multiple previous photos
  const handleConfirmPreviousPhotosSelection = () => {
    if (selectedPreviousPhotos.length === 0) {
      setImageValidationError('❌ Please select at least one photo');
      return;
    }
    
    if (!selectedType) {
      console.error('No type provided');
      return;
    }
    
    console.log('Confirming selection of photos:', { type: selectedType, photos: selectedPreviousPhotos });
    
    // Close photo modal first
    setShowPhotoModal(false);
    setImageValidationError('');
    
    // Then show service selection modal with the selected photos
    const basePrice = getItemPrice(selectedType);
    setPendingItem({
      type: selectedType,
      photos: selectedPreviousPhotos,
      basePrice,
      quantity: selectedPreviousPhotos.length
    });
    setShowServiceModal(true);
    
    // Clear selections
    setSelectedPreviousPhotos([]);
  };

  // Handle selecting existing photo (single click - for backward compatibility)
  const handleSelectExistingPhoto = (type, photoUrl) => {
    if (!photoUrl) {
      console.error('No photo URL provided');
      setImageValidationError('❌ Error: Photo URL is missing');
      return;
    }
    
    if (!type) {
      console.error('No type provided');
      return;
    }
    
    // For single selection, directly proceed
    setShowPhotoModal(false);
    setImageValidationError('');
    
    const basePrice = getItemPrice(type);
    setPendingItem({
      type,
      photos: [photoUrl],
      basePrice,
      quantity: 1
    });
    setShowServiceModal(true);
    setSelectedPreviousPhotos([]);
  };

  // Toggle service for an item (in the list)
  const toggleItemService = (itemId, serviceId) => {
    setFormData(prev => {
      const updatedItems = prev.items.map(item => {
        if (item.id === itemId) {
          const service = serviceOptions.find(s => s.id === serviceId);
          const hasService = item.services.includes(serviceId);
          
          let newServices;
          if (hasService) {
            newServices = item.services.filter(s => s !== serviceId);
          } else {
            newServices = [...item.services, serviceId];
          }

          // Calculate service price per item, then multiply by quantity
          const servicePricePerItem = newServices.reduce((total, sid) => {
            const svc = serviceOptions.find(s => s.id === sid);
            return total + (svc ? svc.price : 0);
          }, 0);
          const servicePrice = servicePricePerItem * item.quantity;

          return {
            ...item,
            services: newServices,
            servicePrice,
            totalPrice: (item.basePrice * item.quantity) + servicePrice
          };
        }
        return item;
      });
      return { ...prev, items: updatedItems };
    });
  };

  // Toggle service for pending item (in service modal)
  const [pendingServices, setPendingServices] = useState([]);
  
  const togglePendingService = (serviceId) => {
    setPendingServices(prev => {
      if (prev.includes(serviceId)) {
        return prev.filter(s => s !== serviceId);
      } else {
        return [...prev, serviceId];
      }
    });
  };

  // Calculate pending item service price (per item)
  const calculatePendingServicePrice = () => {
    const servicePricePerItem = pendingServices.reduce((total, sid) => {
      const svc = serviceOptions.find(s => s.id === sid);
      return total + (svc ? svc.price : 0);
    }, 0);
    // Multiply by quantity (service price is per item)
    return servicePricePerItem * (pendingItem?.quantity || 1);
  };

  // Confirm and add item with selected services
  const confirmItemWithServices = () => {
    if (!pendingItem) return;

    // Calculate service price per item
    const servicePricePerItem = pendingServices.reduce((total, sid) => {
      const svc = serviceOptions.find(s => s.id === sid);
      return total + (svc ? svc.price : 0);
    }, 0);
    
    // Service price = per item price * quantity
    const servicePrice = servicePricePerItem * pendingItem.quantity;
    const baseTotal = pendingItem.basePrice * pendingItem.quantity;
    const totalPrice = baseTotal + servicePrice;

    const newItem = {
      id: Date.now().toString(),
      type: pendingItem.type,
      quantity: pendingItem.quantity,
      photos: pendingItem.photos,
      services: [...pendingServices].sort(), // Sort for consistent comparison
      basePrice: pendingItem.basePrice,
      servicePrice,
      totalPrice
    };

    // Check if item of same type AND same services exists
    // Only merge if both type and services match exactly
    const existingItemIndex = formData.items.findIndex(item => {
      // Compare type
      if (item.type !== pendingItem.type) return false;
      
      // Compare services (sorted arrays for consistent comparison)
      const itemServices = [...item.services].sort();
      const pendingServicesSorted = [...pendingServices].sort();
      
      // Check if services arrays are identical
      if (itemServices.length !== pendingServicesSorted.length) return false;
      
      return itemServices.every((serviceId, index) => serviceId === pendingServicesSorted[index]);
    });
    
    if (existingItemIndex >= 0) {
      // Update existing item (same type AND same services - merge photos)
      setFormData(prev => {
        const updatedItems = [...prev.items];
        const existingItem = updatedItems[existingItemIndex];
        const newQuantity = existingItem.photos.length + pendingItem.photos.length;
        
        // Recalculate service price based on new quantity (per item)
        const servicePricePerItem = existingItem.services.reduce((total, sid) => {
          const svc = serviceOptions.find(s => s.id === sid);
          return total + (svc ? svc.price : 0);
        }, 0);
        const newServicePrice = servicePricePerItem * newQuantity;
        
        updatedItems[existingItemIndex] = {
          ...existingItem,
          photos: [...existingItem.photos, ...pendingItem.photos],
          quantity: newQuantity,
          // Services remain the same (already matched)
          servicePrice: newServicePrice, // Recalculate based on new quantity
        };
        updatedItems[existingItemIndex].totalPrice = 
          (updatedItems[existingItemIndex].basePrice * updatedItems[existingItemIndex].quantity) + 
          updatedItems[existingItemIndex].servicePrice;
        return { ...prev, items: updatedItems };
      });
    } else {
      // Add new item (different type OR different services = separate card)
      setFormData(prev => ({
        ...prev,
        items: [...prev.items, newItem]
      }));
    }

    // Reset and close modal
    setPendingItem(null);
    setPendingServices([]);
    setShowServiceModal(false);
  };

  // Remove item
  const removeItem = (itemId) => {
    setFormData(prev => ({
      ...prev,
      items: prev.items.filter(item => item.id !== itemId)
    }));
  };

  // Calculate total - memoized for performance
  const calculateTotal = useMemo(() => {
    return formData.items.reduce((total, item) => total + (item.totalPrice || 0), 0);
  }, [formData.items]);

  // Handle submit
  const handleSubmit = async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      const itemsPayload = formData.items.map(item => ({
        id: item.id,
        type: item.type,
        quantity: item.quantity,
        photos: item.photos || [],
        basePrice: item.basePrice,
        services: item.services,
        servicePrice: item.servicePrice,
        totalPrice: item.totalPrice
      }));

      const payload = {
        customerId: user.id,
        customerName: user.name,
        customerEmail: user.email,
        items: itemsPayload,
        totalAmount: calculateTotal,
        city: formData.city,
        shopOwnerId: formData.selectedShopOwner?.id || null,
        shopOwnerName: formData.selectedShopOwner?.name || null,
        deliveryAddress: formData.deliveryAddress,
        phoneNumber: formData.phoneNumber,
        specialInstructions: formData.specialInstructions,
        status: 'pending',
        createdAt: new Date().toISOString(),
        estimatedDelivery: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString()
      };

      if (isEditMode && editOrderId) {
        // Update existing order
        await updateOrder(editOrderId, payload);
        alert('Order updated successfully!');
        navigate('/customer-dashboard');
      } else {
        // Create new order
        console.log('Creating order with payload:', payload);
        const resultOrderId = await createOrder(payload);
        console.log('Order created, orderId:', resultOrderId);
        if (resultOrderId) {
          // Send notification to shop (placeholder)
          if (formData.selectedShopOwner?.id) {
            // TODO: Implement notification system
            console.log('Notification sent to shop:', formData.selectedShopOwner.id);
          }
          // Refresh orders before navigating to ensure new order appears
          if (user?.id) {
            console.log('Refreshing orders for user.id:', user.id);
            await fetchOrders(user.id);
            // Also try with frontendId if available
            if (user.frontendId && user.frontendId !== user.id) {
              console.log('Also refreshing orders for user.frontendId:', user.frontendId);
              await fetchOrders(user.frontendId);
            }
          }
          navigate('/customer-dashboard');
        } else {
          throw new Error('Order creation failed - no orderId returned');
        }
      }
    } catch (error) {
      console.error('Error creating/updating order:', error);
      alert(`Failed to ${isEditMode ? 'update' : 'create'} order: ${error.message || 'Please try again.'}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper to get images to show in modal
  const imagesForModal = (type) => {
    if (!type) return [];
    
    // Normalize type name to match API format
    let typeKey = type.toUpperCase().trim();
    
    // Handle common variations
    const typeMap = {
      'PANT': 'PANT',
      'PANTS': 'PANT',
      'SHIRT': 'SHIRT',
      'T-SHIRT': 'T_SHIRT',
      'TSHIRT': 'T_SHIRT',
      'T_SHIRT': 'T_SHIRT',
      'KURTI': 'KURTI',
      'SHORTS': 'SHORTS',
      'SARI': 'SARI',
      'JACKET': 'JACKET',
      'BEDSHEET': 'BEDSHEETS',
      'BEDSHEETS': 'BEDSHEETS',
      'BLANKET': 'BLANKET',
      'GIRLS TOPS': 'GIRLS_TOPS',
      'GIRLS_TOPS': 'GIRLS_TOPS',
      'OTHER': 'OTHER'
    };
    
    // Replace spaces with underscores and map
    typeKey = typeKey.replace(/\s+/g, '_');
    typeKey = typeMap[typeKey] || typeKey;
    
    const saved = savedImagesByType[typeKey] || [];
    return saved;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">{isEditMode ? 'Edit Order' : 'Create New Order'}</h1>
        <div className="flex items-center space-x-4">
          {[1, 2, 3, 4].map(stepNumber => (
            <div key={stepNumber} className="flex items-center">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                  step >= stepNumber ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'
                }`}
              >
                {stepNumber}
              </div>
              {stepNumber < 4 && (
                <div className={`w-12 h-1 ${step > stepNumber ? 'bg-blue-600' : 'bg-gray-200'}`} />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-lg border border-gray-100">
        {/* Step 1: City and Shop Selection */}
        {step === 1 && (
          <div className="p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">Select City and Shop</h2>

            <div className="space-y-6 mb-8">
              <div>
                <label className="block text-sm font-medium mb-2">City *</label>
                <input
                  type="text"
                  value={formData.city}
                  onChange={(e) =>
                    setFormData({ ...formData, city: e.target.value, selectedShopOwner: null })
                  }
                  placeholder="Enter your city"
                  className="w-full px-4 py-3 border rounded-lg"
                />
                {user?.city && (
                  <p className="text-xs text-gray-500 mt-1">
                    Default: {user.city} (from registration)
                  </p>
                )}
              </div>

              {formData.city.trim() !== '' && (
                <div>
                  <label className="block text-sm font-medium mb-2">Search Shop by Name</label>
                  <div className="relative mb-4">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                    <input
                      type="text"
                      value={shopSearchQuery}
                      onChange={(e) => setShopSearchQuery(e.target.value)}
                      placeholder="Search shops by name..."
                      className="w-full pl-10 pr-4 py-3 border rounded-lg"
                    />
                  </div>

                  {loadingShopOwners ? (
                    <div className="text-center py-4 text-gray-500">Loading shops...</div>
                  ) : filteredShops.length > 0 ? (
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {filteredShops.map(shop => (
                        <div
                          key={shop.id}
                          onClick={() => setFormData({ ...formData, selectedShopOwner: shop })}
                          className={`p-4 border-2 rounded-lg cursor-pointer transition-all ${
                            formData.selectedShopOwner?.id === shop.id
                              ? 'border-blue-500 bg-blue-50'
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <h3 className="font-medium">{shop.name || 'Unnamed Shop'}</h3>
                              <p className="text-sm text-gray-600">{shop.city}</p>
                              {shop.phone && (
                                <p className="text-xs text-gray-500 mt-1">{shop.phone}</p>
                              )}
                            </div>
                            <div
                              className={`w-5 h-5 rounded-full border-2 ${
                                formData.selectedShopOwner?.id === shop.id
                                  ? 'bg-blue-500 border-blue-500'
                                  : 'border-gray-300'
                              }`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-4 text-gray-500">
                      No shops found in {formData.city}. Please try another city.
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setStep(2)}
                disabled={!formData.selectedShopOwner}
                className="bg-blue-600 text-white px-6 py-3 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next: Select Items
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Item Selection - Two Panel Layout */}
        {step === 2 && (
          <div className="p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">Select Your Items</h2>
            <p className="text-sm text-gray-600 mb-4">
              Shop: <span className="font-medium">{formData.selectedShopOwner?.name}</span>
            </p>

            <div className="grid md:grid-cols-2 gap-6 mb-8">
              {/* Left Panel: Available Categories */}
              <div className="border-r pr-6">
                <h3 className="font-medium text-gray-900 mb-4">Available Categories</h3>
                <div className="grid grid-cols-2 gap-3 max-h-96 overflow-y-auto">
                  {availableCategories.map(category => {
                    const price = getItemPrice(category.name);
                    return (
                      <button
                        key={category.name}
                        onClick={() => openPhotoModal(category.name)}
                        className="p-3 border border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 text-left transition-all"
                      >
                        <div className="font-medium text-sm">{category.name}</div>
                        <div className="text-xs text-gray-600 mt-1">
                          ₹{price} each
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Panel: Selected Items - Simplified View */}
              <div>
                <h3 className="font-medium text-gray-900 mb-4">Selected Items</h3>
                {formData.items.length > 0 ? (
                  <div className="space-y-3 max-h-[600px] overflow-y-auto">
                    {formData.items.map(item => {
                      // Get service names
                      const selectedServiceNames = item.services.map(sid => {
                        const svc = serviceOptions.find(s => s.id === sid);
                        return svc ? svc.name : '';
                      }).filter(Boolean);

                      return (
                        <div
                          key={item.id}
                          onClick={() => {
                            setEditingItem(item);
                            setEditServices([...item.services]);
                            setShowEditServiceModal(true);
                          }}
                          className="p-3 bg-white rounded-lg border-2 border-gray-200 hover:border-blue-400 hover:shadow-md transition-all cursor-pointer"
                        >
                          {/* Photo, Item Type, Remove Button */}
                          <div className="flex items-center gap-3">
                            {/* Photo */}
                            {item.photos && item.photos.length > 0 ? (
                              <div className="flex-shrink-0">
                                <img
                                  src={item.photos[0]}
                                  alt={item.type}
                                  className="w-12 h-12 object-cover rounded border border-gray-200"
                                />
                              </div>
                            ) : (
                              <div className="w-12 h-12 bg-gray-100 rounded border border-gray-200 flex items-center justify-center">
                                <span className="text-xs text-gray-400">No photo</span>
                              </div>
                            )}
                            
                            {/* Item Details */}
                            <div className="flex-1 min-w-0">
                              <div className="font-semibold text-sm text-gray-900">{item.type}</div>
                              <div className="text-xs text-gray-500 mt-0.5">
                                {item.quantity} item{item.quantity !== 1 ? 's' : ''}
                              </div>
                              {/* Selected Services */}
                              {selectedServiceNames.length > 0 ? (
                                <div className="text-xs text-blue-600 mt-1">
                                  Services: {selectedServiceNames.join(', ')}
                                </div>
                              ) : (
                                <div className="text-xs text-gray-400 mt-1 italic">
                                  Click to add services
                                </div>
                              )}
                              {/* Price */}
                              <div className="text-xs font-semibold text-gray-900 mt-1">
                                Total: ₹{item.totalPrice}
                              </div>
                            </div>

                            {/* Remove Button */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation(); // Prevent opening edit modal
                                removeItem(item.id);
                              }}
                              className="flex-shrink-0 text-red-600 hover:text-red-700 hover:bg-red-50 p-1 rounded transition-colors"
                              title="Remove item"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-12 text-gray-500">
                    <div className="text-sm mb-2">No items selected yet.</div>
                    <div className="text-xs">Click on a category to add photos and select services.</div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-between">
              <button
                onClick={() => setStep(1)}
                className="bg-gray-100 px-6 py-3 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Back
              </button>
              <button
                onClick={() => setStep(4)}
                disabled={formData.items.length === 0}
                className="bg-blue-600 text-white px-6 py-3 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
              >
                Next: Address Confirmation
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Address Confirmation */}
        {step === 3 && (
          <div className="p-6">
            <h2 className="text-xl font-semibold mb-6">Confirm Delivery Details</h2>

            <div className="space-y-6 mb-8">
              <div>
                <label className="block text-sm font-medium mb-2">Delivery Address *</label>
                <textarea
                  value={formData.deliveryAddress}
                  onChange={e =>
                    setFormData({ ...formData, deliveryAddress: e.target.value })
                  }
                  className="w-full px-4 py-3 border rounded-lg"
                  rows={3}
                  placeholder="Enter your complete delivery address"
                />
                {user?.address && (
                  <p className="text-xs text-gray-500 mt-1">
                    Default: {user.address} (from registration)
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Phone Number *</label>
                <input
                  type="tel"
                  value={formData.phoneNumber}
                  onChange={e =>
                    setFormData({ ...formData, phoneNumber: e.target.value })
                  }
                  className="w-full px-4 py-3 border rounded-lg"
                  placeholder="+91 98765 43210"
                />
                {user?.phone && (
                  <p className="text-xs text-gray-500 mt-1">
                    Default: {user.phone} (from registration)
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Special Instructions</label>
                <textarea
                  value={formData.specialInstructions}
                  onChange={e =>
                    setFormData({ ...formData, specialInstructions: e.target.value })
                  }
                  className="w-full px-4 py-3 border rounded-lg"
                  rows={3}
                  placeholder="Any special instructions for the laundry service..."
                />
              </div>
            </div>

            <div className="flex justify-between">
              <button
                onClick={() => setStep(2)}
                className="bg-gray-100 px-6 py-3 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Back
              </button>
              <button
                onClick={() => setStep(4)}
                disabled={!formData.deliveryAddress.trim() || !formData.phoneNumber.trim()}
                className="bg-blue-600 text-white px-6 py-3 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
              >
                Next: Review Order
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Review Order */}
        {step === 4 && (
          <div className="p-6">
            <h2 className="text-xl font-semibold mb-6">Review Your Order</h2>

            <div className="space-y-6 mb-8">
              {/* Items with photos */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-medium mb-4">Items ({formData.items.reduce((t, i) => t + i.quantity, 0)})</h3>
                <div className="space-y-4">
                  {formData.items.map(item => (
                    <div key={item.id} className="bg-white p-4 rounded-lg border border-gray-200">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <h4 className="font-medium">{item.type}</h4>
                          <p className="text-sm text-gray-600">Quantity: {item.quantity}</p>
                        </div>
                        <button
                          onClick={() => {
                            removeItem(item.id);
                            if (formData.items.length === 1) {
                              setStep(2);
                            }
                          }}
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </div>
                      
                      {item.photos && item.photos.length > 0 && (
                        <div className="flex gap-2 mb-3 flex-wrap">
                          {item.photos.map((photo, idx) => (
                            <img
                              key={idx}
                              src={photo}
                              alt={`${item.type} ${idx + 1}`}
                              className="w-16 h-16 object-cover rounded"
                            />
                          ))}
                        </div>
                      )}

                      <div className="text-sm space-y-1">
                        <div className="flex justify-between">
                          <span>Base Price:</span>
                          <span>₹{item.basePrice} × {item.quantity} = ₹{item.basePrice * item.quantity}</span>
                        </div>
                        {item.services.length > 0 && (
                          <div className="flex justify-between">
                            <span>Services:</span>
                            <span>
                              {item.services.map(sid => {
                                const svc = serviceOptions.find(s => s.id === sid);
                                return svc ? svc.name : '';
                              }).filter(Boolean).join(', ')}
                            </span>
                          </div>
                        )}
                        {item.servicePrice > 0 && (
                          <div className="flex justify-between">
                            <span>Service Price:</span>
                            <span>₹{item.servicePrice}</span>
                          </div>
                        )}
                        <div className="flex justify-between font-semibold pt-2 border-t">
                          <span>Item Total:</span>
                          <span>₹{item.totalPrice}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Order Summary */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-medium mb-3">Order Summary</h3>
                <div className="text-sm text-gray-600 space-y-1">
                  <div><strong>Shop:</strong> {formData.selectedShopOwner?.name}</div>
                  <div><strong>City:</strong> {formData.city}</div>
                  <div><strong>Address:</strong> {formData.deliveryAddress}</div>
                  <div><strong>Phone:</strong> {formData.phoneNumber}</div>
                  {formData.specialInstructions && (
                    <div><strong>Instructions:</strong> {formData.specialInstructions}</div>
                  )}
                </div>
              </div>

              <div className="border-t pt-4">
                <div className="flex justify-between text-lg font-semibold">
                  <span>Total Amount:</span>
                  <span className="text-blue-600">₹{calculateTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-between">
              <button
                onClick={() => setStep(3)}
                className="bg-gray-100 px-6 py-3 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Back
              </button>
              <button
                onClick={handleSubmit}
                disabled={isLoading || formData.items.length === 0}
                className="bg-blue-600 text-white px-8 py-3 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin mr-2" />
                    {isEditMode ? 'Updating Order...' : 'Placing Order...'}
                  </>
                ) : (
                  isEditMode ? 'Update Order' : 'Place Order'
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Photo selection / upload modal */}
      {showPhotoModal && selectedType && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
          <div className="bg-white p-6 rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-medium">Add Photos for {selectedType}</h3>
              <button 
                onClick={() => {
                  setShowPhotoModal(false);
                  setImageValidationError('');
                  setSelectedPreviousPhotos([]);
                }} 
                className="p-1 rounded-full hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {imageValidationError && (
              <div className={`mb-4 p-4 rounded-lg text-sm font-medium ${
                imageValidationError.includes('✅')
                  ? 'bg-green-50 border-2 border-green-300 text-green-800'
                  : imageValidationError.includes('⚠️') || imageValidationError.includes('unavailable')
                  ? 'bg-yellow-50 border-2 border-yellow-300 text-yellow-800'
                  : 'bg-red-50 border-2 border-red-300 text-red-700'
              }`}>
                <div className="flex items-start gap-2">
                  <span className="text-lg">{imageValidationError.includes('✅') ? '✅' : imageValidationError.includes('⚠️') ? '⚠️' : '❌'}</span>
                  <span className="flex-1">{imageValidationError.replace(/^[✅⚠️❌]\s*/, '')}</span>
                </div>
              </div>
            )}

            <div className="space-y-4">
              <div className="flex gap-3">
                <label className="flex-1 flex items-center justify-center gap-2 border-2 border-dashed border-gray-300 p-4 rounded-lg cursor-pointer hover:border-blue-500 transition-colors">
                  <Camera className="h-5 w-5 text-gray-600" />
                  <span className="text-sm font-medium">Take Photo(s)</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    multiple
                    className="hidden"
                    onChange={(e) => handlePhotoUpload(e, selectedType)}
                    disabled={uploadingImage}
                  />
                </label>

                <label className="flex-1 flex items-center justify-center gap-2 border-2 border-dashed border-gray-300 p-4 rounded-lg cursor-pointer hover:border-blue-500 transition-colors">
                  <Upload className="h-5 w-5 text-gray-600" />
                  <span className="text-sm font-medium">Upload from Gallery</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handlePhotoUpload(e, selectedType)}
                    disabled={uploadingImage}
                  />
                </label>
              </div>

              {uploadingImage && (
                <div className="text-center py-4">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-600" />
                  <p className="text-sm text-gray-600 mt-2">Processing images...</p>
                </div>
              )}

              {imagesForModal(selectedType).length > 0 ? (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-medium text-sm text-gray-700">Choose from previous uploads:</p>
                    {selectedPreviousPhotos.length > 0 && (
                      <span className="text-xs text-blue-600 font-medium">
                        {selectedPreviousPhotos.length} selected
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto mb-3">
                    {imagesForModal(selectedType).map((url, idx) => {
                      if (!url) return null; // Skip invalid URLs
                      
                      const isSelected = selectedPreviousPhotos.includes(url);
                      
                      return (
                        <div
                          key={`${selectedType}-${idx}-${url}`}
                          className="relative group"
                        >
                          <button
                            type="button"
                            className={`relative w-full h-20 rounded border-2 transition-all overflow-hidden focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                              isSelected 
                                ? 'border-blue-500 ring-2 ring-blue-300' 
                                : 'border-gray-200 hover:border-blue-400'
                            }`}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              togglePreviousPhotoSelection(url);
                            }}
                          >
                            <img
                        src={url}
                              alt={`Previous ${selectedType} ${idx + 1}`}
                              className={`w-full h-full object-cover ${isSelected ? 'opacity-75' : ''}`}
                              onError={(e) => {
                                console.error('Image failed to load:', url);
                                e.target.parentElement.parentElement.classList.add('bg-red-50');
                                e.target.parentElement.parentElement.innerHTML = '<div class="text-red-500 text-xs p-2 flex items-center justify-center h-full">Failed to load</div>';
                              }}
                            />
                            {/* Checkbox overlay */}
                            <div className={`absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                              isSelected 
                                ? 'bg-blue-500 border-2 border-blue-600' 
                                : 'bg-white border-2 border-gray-300 group-hover:border-blue-400'
                            }`}>
                              {isSelected && (
                                <Check className="h-3 w-3 text-white" />
                              )}
                  </div>
                            {/* Hover overlay */}
                            {!isSelected && (
                              <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-10 rounded transition-opacity" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  {selectedPreviousPhotos.length > 0 && (
                    <div className="flex justify-end gap-2 pt-2 border-t">
                      <button
                        type="button"
                        onClick={() => setSelectedPreviousPhotos([])}
                        className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors"
                      >
                        Clear Selection
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmPreviousPhotosSelection}
                        className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors font-medium"
                      >
                        Add {selectedPreviousPhotos.length} Photo{selectedPreviousPhotos.length !== 1 ? 's' : ''} to Order
                      </button>
                </div>
              )}
            </div>
              ) : (
                <div className="text-center py-4 text-gray-500 text-sm">
                  No previous uploads for {selectedType}. Upload photos to see them here next time.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Service Selection Modal - appears after photos are selected */}
      {showServiceModal && pendingItem && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
          <div className="bg-white p-6 rounded-xl shadow-xl w-full max-w-lg">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-medium">Select Services for {pendingItem.type}</h3>
              <button 
                onClick={() => {
                  setShowServiceModal(false);
                  setPendingItem(null);
                  setPendingServices([]);
                }} 
                className="p-1 rounded-full hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Show selected photos */}
            <div className="mb-4">
              <p className="text-sm text-gray-600 mb-2">
                {pendingItem.photos.length} photo{pendingItem.photos.length !== 1 ? 's' : ''} selected:
              </p>
              <div className="flex gap-2 flex-wrap max-h-32 overflow-y-auto">
                {pendingItem.photos.map((photo, idx) => (
                  <img
                    key={idx}
                    src={photo}
                    alt={`${pendingItem.type} ${idx + 1}`}
                    className="w-16 h-16 object-cover rounded border border-gray-200"
                  />
                ))}
              </div>
            </div>

            {/* Service Selection */}
            <div className="mb-4">
              <p className="text-sm font-medium text-gray-700 mb-3">Select Services:</p>
              <div className="grid grid-cols-2 gap-3">
                {serviceOptions.map(service => (
                  <label
                    key={service.id}
                    className={`flex items-center gap-2 p-3 border-2 rounded-lg cursor-pointer transition-all ${
                      pendingServices.includes(service.id)
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={pendingServices.includes(service.id)}
                      onChange={() => togglePendingService(service.id)}
                      className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <div className="flex-1">
                      <div className="text-sm font-medium">{service.name}</div>
                      <div className="text-xs text-gray-600">₹{service.price}</div>
                    </div>
                    {pendingServices.includes(service.id) && (
                      <Check className="h-5 w-5 text-blue-600 flex-shrink-0" />
                    )}
                  </label>
                ))}
              </div>
            </div>

            {/* Price Summary */}
            <div className="mb-4 p-3 bg-gray-50 rounded-lg">
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600">Base Price:</span>
                <span className="font-medium">₹{pendingItem.basePrice} × {pendingItem.quantity} = ₹{pendingItem.basePrice * pendingItem.quantity}</span>
              </div>
              {calculatePendingServicePrice() > 0 && (
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600">Service Price ({pendingItem?.quantity || 0} items):</span>
                  <span className="font-medium">₹{calculatePendingServicePrice()}</span>
                </div>
              )}
              <div className="flex justify-between items-center mt-2 pt-2 border-t border-gray-300">
                <span className="font-semibold text-gray-900">Total:</span>
                <span className="font-bold text-blue-600 text-lg">
                  ₹{(pendingItem.basePrice * pendingItem.quantity) + calculatePendingServicePrice()}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowServiceModal(false);
                  setPendingItem(null);
                  setPendingServices([]);
                }}
                className="flex-1 bg-gray-100 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmItemWithServices}
                className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Add to Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Service Modal - appears when clicking on an item */}
      {showEditServiceModal && editingItem && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
          <div className="bg-white p-6 rounded-xl shadow-xl w-full max-w-lg">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-medium">Edit Services for {editingItem.type}</h3>
              <button 
                onClick={() => {
                  setShowEditServiceModal(false);
                  setEditingItem(null);
                  setEditServices([]);
                }} 
                className="p-1 rounded-full hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Show item photos */}
            <div className="mb-4">
              <p className="text-sm text-gray-600 mb-2">
                {editingItem.photos.length} photo{editingItem.photos.length !== 1 ? 's' : ''}:
              </p>
              <div className="flex gap-2 flex-wrap max-h-32 overflow-y-auto">
                {editingItem.photos.map((photo, idx) => (
                  <img
                    key={idx}
                    src={photo}
                    alt={`${editingItem.type} ${idx + 1}`}
                    className="w-16 h-16 object-cover rounded border border-gray-200"
                  />
                ))}
              </div>
            </div>

            {/* Service Selection */}
            <div className="mb-4">
              <p className="text-sm font-medium text-gray-700 mb-3">Select Services:</p>
              <div className="grid grid-cols-2 gap-3">
                {serviceOptions.map(service => (
                  <label
                    key={service.id}
                    className={`flex items-center gap-2 p-3 border-2 rounded-lg cursor-pointer transition-all ${
                      editServices.includes(service.id)
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={editServices.includes(service.id)}
                      onChange={() => {
                        if (editServices.includes(service.id)) {
                          setEditServices(editServices.filter(s => s !== service.id));
                        } else {
                          setEditServices([...editServices, service.id]);
                        }
                      }}
                      className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <div className="flex-1">
                      <div className="text-sm font-medium">{service.name}</div>
                      <div className="text-xs text-gray-600">₹{service.price}</div>
                    </div>
                    {editServices.includes(service.id) && (
                      <Check className="h-5 w-5 text-blue-600 flex-shrink-0" />
                    )}
                  </label>
                ))}
              </div>
            </div>

            {/* Price Summary */}
            <div className="mb-4 p-3 bg-gray-50 rounded-lg">
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600">Base Price:</span>
                <span className="font-medium">₹{editingItem.basePrice} × {editingItem.quantity} = ₹{editingItem.basePrice * editingItem.quantity}</span>
              </div>
              {(() => {
                // Calculate service price per item, then multiply by quantity
                const editServicePricePerItem = editServices.reduce((total, sid) => {
                  const svc = serviceOptions.find(s => s.id === sid);
                  return total + (svc ? svc.price : 0);
                }, 0);
                const editServicePrice = editServicePricePerItem * (editingItem?.quantity || 1);
                return editServicePrice > 0 ? (
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">Service Price ({editingItem?.quantity || 0} items):</span>
                    <span className="font-medium">₹{editServicePrice}</span>
                  </div>
                ) : null;
              })()}
              <div className="flex justify-between items-center mt-2 pt-2 border-t border-gray-300">
                <span className="font-semibold text-gray-900">Total:</span>
                <span className="font-bold text-blue-600 text-lg">
                  ₹{editingItem.basePrice * editingItem.quantity + (editServices.reduce((total, sid) => {
                    const svc = serviceOptions.find(s => s.id === sid);
                    return total + (svc ? svc.price : 0);
                  }, 0) * editingItem.quantity)}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowEditServiceModal(false);
                  setEditingItem(null);
                  setEditServices([]);
                }}
                className="flex-1 bg-gray-100 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  // Update the item with new services
                  // Calculate service price per item, then multiply by quantity
                  const servicePricePerItem = editServices.reduce((total, sid) => {
                    const svc = serviceOptions.find(s => s.id === sid);
                    return total + (svc ? svc.price : 0);
                  }, 0);
                  const servicePrice = servicePricePerItem * editingItem.quantity;

                  setFormData(prev => ({
                    ...prev,
                    items: prev.items.map(item =>
                      item.id === editingItem.id
                        ? {
                            ...item,
                            services: [...editServices],
                            servicePrice,
                            totalPrice: (item.basePrice * item.quantity) + servicePrice
                          }
                        : item
                    )
                  }));

                  setShowEditServiceModal(false);
                  setEditingItem(null);
                  setEditServices([]);
                }}
                className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CreateOrder;
// update 28

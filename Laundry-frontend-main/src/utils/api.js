/**
 * API utility functions for consistent API calls
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';
const IMAGE_PROCESSING_URL = import.meta.env.VITE_IMAGE_PROCESSING_URL || 'http://localhost:5001';

/**
 * Generic API fetch wrapper with error handling
 */
export const apiCall = async (endpoint, options = {}) => {
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `API error: ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('API call failed:', error);
    throw error;
  }
};

/**
 * Upload image to processing service
 * Falls back to local object URL if service is unavailable
 */
export const processImage = async (file, itemType) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('type', itemType.toUpperCase().replace(' ', '_'));

  try {
    // Create abort controller for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout

    const response = await fetch(`${IMAGE_PROCESSING_URL}/process-image`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      
      // If validation failed (400), return error - don't fallback to local preview
      if (response.status === 400) {
        return {
          valid: false,
          error: errorData.error || errorData.message || 'Image validation failed',
          message: errorData.message || errorData.error || 'Image does not appear to be clothing. Please upload a photo of clothing items only.',
        };
      }
      
      throw new Error(errorData.error || errorData.message || 'Image processing failed');
    }

    const result = await response.json();
    
    // Check if validation failed even with 200 status
    if (result.valid === false) {
      return {
        valid: false,
        error: result.error || result.message || 'Image validation failed',
        message: result.message || result.error || 'Image does not appear to be clothing. Please upload a photo of clothing items only.',
      };
    }
    
    return {
      ...result,
      valid: result.valid !== false, // Default to true if not specified
    };
  } catch (error) {
    // Check if it's a connection error or timeout
    const isConnectionError = 
      (error.name === 'TypeError' && error.message.includes('Failed to fetch')) ||
      error.name === 'AbortError' ||
      error.message.includes('network') ||
      error.message.includes('connection');
    
    if (isConnectionError) {
      console.warn('Image processing service unavailable');
      // Don't fallback to accepting any image - return error
      return {
        valid: false,
        error: 'Image processing service unavailable. Please start the Python service at localhost:5001 to validate and process images.',
        message: 'Cannot validate image. Please ensure the image processing service is running.',
        serviceUnavailable: true
      };
    }
    
    // For validation errors, don't fallback - return error
    if (error.message && (error.message.includes('clothing') || error.message.includes('validation'))) {
      return {
        valid: false,
        error: error.message,
        message: error.message,
      };
    }
    
    // For other errors, still provide fallback
    console.error('Image processing failed:', error);
    const localUrl = URL.createObjectURL(file);
    return {
      imageUrl: localUrl,
      valid: true,
      isLocal: true,
      message: 'Using local preview due to processing error.',
    };
  }
};

/**
 * Validate image before processing
 */
export const validateImage = async (file, itemType) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('type', itemType.toUpperCase().replace(' ', '_'));

  try {
    const response = await fetch(`${IMAGE_PROCESSING_URL}/validate-image`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      return { valid: false, message: 'Validation failed' };
    }

    return await response.json();
  } catch (error) {
    console.error('Image validation failed:', error);
    return { valid: false, message: error.message };
  }
};

/**
 * Get shops by city
 */
export const getShopsByCity = async (city) => {
  return apiCall(`/shops?city=${encodeURIComponent(city)}`);
};

// Get single shop (id or frontendId)
export const getShopById = async (shopId) => {
  return apiCall(`/shops/${shopId}`);
};

// Update shop basic info
export const updateShopInfo = async (shopId, info) => {
  return apiCall(`/shops/${shopId}`, {
    method: 'PUT',
    body: JSON.stringify(info),
  });
};

// Update category prices (map of name->price)
export const updateShopCategories = async (shopId, categories) => {
  return apiCall(`/shops/${shopId}/categories`, {
    method: 'PUT',
    body: JSON.stringify(categories),
  });
};

// Custom categories
export const addCustomCategoryApi = async (shopId, name, price) => {
  return apiCall(`/shops/${shopId}/custom-categories`, {
    method: 'POST',
    body: JSON.stringify({ name, price: price === '' || price === null ? null : Number(price) }),
  });
};

export const removeCustomCategoryApi = async (shopId, name) => {
  return apiCall(`/shops/${shopId}/custom-categories/${encodeURIComponent(name)}`, {
    method: 'DELETE',
  });
};

// Unavailable dates
export const addUnavailableDateApi = async (shopId, date) => {
  return apiCall(`/shops/${shopId}/unavailable-dates`, {
    method: 'POST',
    body: JSON.stringify({ date }),
  });
};

export const removeUnavailableDateApi = async (shopId, date) => {
  return apiCall(`/shops/${shopId}/unavailable-dates/${encodeURIComponent(date)}`, {
    method: 'DELETE',
  });
};

// Shop orders
export const getShopOrders = async (shopId) => {
  return apiCall(`/shops/${shopId}/orders`);
};

export const getShopOrdersByDateRange = async (shopId, from, to) => {
  const params = new URLSearchParams({ from, to });
  return apiCall(`/shops/${shopId}/orders/range?${params.toString()}`);
};

export const getShopOrdersSummary = async (shopId, from, to) => {
  const params = new URLSearchParams();
  if (from) params.append('from', from);
  if (to) params.append('to', to);
  const suffix = params.toString() ? `?${params.toString()}` : '';
  return apiCall(`/shops/${shopId}/orders/summary${suffix}`);
};

export const updateShopOrderStatus = async (shopId, orderId, status) => {
  return apiCall(`/shops/${shopId}/orders/${orderId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status: status?.toUpperCase?.() || status }),
  });
};

export const updateShopPaymentStatus = async (shopId, orderId, paymentStatus) => {
  return apiCall(`/shops/${shopId}/orders/${orderId}/payment`, {
    method: 'PATCH',
    body: JSON.stringify({ paymentStatus: paymentStatus?.toUpperCase?.() || paymentStatus }),
  });
};

export const toggleItemServiceCompletion = async (shopId, orderId, itemId, service) => {
  return apiCall(`/shops/${shopId}/orders/${orderId}/items/${itemId}/services/${encodeURIComponent(service)}/toggle`, {
    method: 'PATCH',
  });
};

export const updateItemStatus = async (shopId, orderId, itemId, status) => {
  return apiCall(`/shops/${shopId}/orders/${orderId}/items/${itemId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
};

/**
 * Get customer clothes by type
 */
export const getCustomerClothesByType = async (customerId, type) => {
  return apiCall(`/customers/${customerId}/clothes/by-type?type=${type}`);
};

/**
 * Register new user
 */
export const registerUser = async (userData) => {
  // Generate frontend ID for mapping
  const frontendId = Math.random().toString(36).substr(2, 9);
  
  const response = await apiCall('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: userData.name,
      email: userData.email,
      password: userData.password,
      phone: userData.phone,
      city: userData.city,
      address: userData.address,
      role: userData.role,
      frontendId: frontendId
    }),
  });
  
  // Map backend response to frontend format
  return {
    id: frontendId, // Use frontend ID for frontend
    backendId: response.id, // Store backend ID for reference
    name: response.name,
    email: response.email,
    phone: response.phone,
    city: response.city,
    address: response.address,
    role: response.role.toLowerCase()
  };
};

/**
 * Login user
 * Role is automatically determined from the database based on the user's record
 * 
 * @param {string} email - User's email address
 * @param {string} password - User's password
 * @returns {Promise<Object>} User object with role determined from database
 */
export const loginUser = async (email, password) => {
  const response = await apiCall('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email,
      password
      // Role is no longer sent - backend determines it from database
    }),
  });
  
  // Map backend response to frontend format
  // Use frontendId if available, otherwise generate one (for backward compatibility)
  const frontendId = response.frontendId || Math.random().toString(36).substr(2, 9);
  
  return {
    id: response.id,
    frontendId: response.frontendId || frontendId,
    name: response.name,
    email: response.email,
    phone: response.phone,
    city: response.city,
    address: response.address,
    role: response.role.toLowerCase() // Role comes from backend
  };
};

/**
 * Customers: list and detail
 */
export const getCustomers = async (search) => {
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  return apiCall(`/customers${query}`);
};

export const getCustomer = async (customerId) => {
  return apiCall(`/customers/${customerId}`);
};

/**
 * Upload customer clothes
 */
export const uploadCustomerClothes = async (customerId, file, type) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('type', type);

  try {
    const response = await fetch(`${API_BASE_URL}/customers/${customerId}/clothes/upload`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error('Upload failed');
    }

    return await response.json();
  } catch (error) {
    console.error('Upload failed:', error);
    throw error;
  }
};

/**
 * Delete customer clothes
 */
export const deleteCustomerClothes = async (customerId, clotheId) => {
  try {
    const response = await fetch(`${API_BASE_URL}/customers/${customerId}/clothes/${clotheId}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      throw new Error('Delete failed');
    }

    return await response.json();
  } catch (error) {
    console.error('Delete failed:', error);
    throw error;
  }
};

/**
 * Update customer profile
 */
export const updateCustomerProfile = async (customerId, profileData) => {
  try {
    const response = await fetch(`${API_BASE_URL}/customers/${customerId}/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(profileData),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || 'Update failed');
    }

    return await response.json();
  } catch (error) {
    console.error('Update profile failed:', error);
    throw error;
  }
};

/**
 * Notifications
 */
export const getNotifications = async ({ customerId, shopId, unreadOnly = false }) => {
  const params = new URLSearchParams();
  if (customerId) params.append('customerId', customerId);
  if (shopId) params.append('shopId', shopId);
  if (unreadOnly) params.append('unreadOnly', 'true');
  return apiCall(`/notifications?${params.toString()}`);
};

export const markNotificationRead = async (notificationId) => {
  return apiCall(`/notifications/${notificationId}/read`, {
    method: 'PATCH',
  });
};

export const markAllNotificationsRead = async ({ customerId, shopId }) => {
  const params = new URLSearchParams();
  if (customerId) params.append('customerId', customerId);
  if (shopId) params.append('shopId', shopId);
  return apiCall(`/notifications/mark-all-read?${params.toString()}`, {
    method: 'PATCH',
  });
};
// update 27

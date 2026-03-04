import React, { useState, useEffect } from 'react';
import { User, LogOut, X, Trash2, Image, Download } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getCustomerClothesByType, deleteCustomerClothes } from '../utils/api';
import { normalizeImageSrc } from '../utils/imageHelpers';

const UserProfile = ({ onLogout }) => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [clothesByCategory, setLothesByCategory] = useState({});
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const categories = [
    'SHIRT', 'PANT', 'T_SHIRT', 'KURTI', 'SHORTS', 'SARI', 
    'JACKET', 'BEDSHEETS', 'BLANKET', 'GIRLS_TOPS', 'OTHER'
  ];

  // Load clothes when profile is opened
  useEffect(() => {
    if (isOpen && user?.id) {
      loadClothesByCategory();
    }
  }, [isOpen, user?.id]);

  const loadClothesByCategory = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const result = {};
      for (const category of categories) {
        try {
          const clothes = await getCustomerClothesByType(user.id, category);
          if (clothes && clothes.length > 0) {
            result[category] = clothes.map(cloth => ({
              id: cloth.id,
              photoUrl: cloth.photoUrl || cloth.imageUrl,
              type: cloth.type
            }));
          }
        } catch (err) {
          // Category has no clothes, skip
        }
      }
      setLothesByCategory(result);
    } catch (err) {
      console.error('Error loading clothes:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteImage = async (clotheId) => {
    if (!window.confirm('Are you sure you want to delete this image?')) return;
    
    setDeletingId(clotheId);
    try {
      await deleteCustomerClothes(user.id, clotheId);
      // Refresh the list
      await loadClothesByCategory();
    } catch (err) {
      console.error('Error deleting image:', err);
      alert('Failed to delete image');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownloadImage = (photoUrl) => {
    if (!photoUrl) return;
    
    // If it's a data URL, create download link
    if (photoUrl.startsWith('data:')) {
      const link = document.createElement('a');
      link.href = photoUrl;
      link.download = `clothing-${Date.now()}.png`;
      link.click();
    } else {
      // If it's a URL, open in new window
      window.open(photoUrl, '_blank');
    }
  };

  const handleLogout = () => {
    setIsOpen(false);
    onLogout();
  };

  if (!user) return null;

  return (
    <div className="relative">
      {/* Profile Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
      >
        <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-600 to-teal-600 flex items-center justify-center text-white text-sm font-semibold">
          {user.name?.charAt(0).toUpperCase()}
        </div>
        <span className="text-sm font-medium text-gray-700 hidden sm:inline">{user.name}</span>
      </button>

      {/* Profile Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-96 bg-white rounded-xl shadow-2xl border border-gray-200 z-50 max-h-[80vh] overflow-y-auto">
          {/* Header */}
          <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-teal-600 px-6 py-4 flex justify-between items-center border-b border-gray-200">
            <h2 className="text-lg font-bold text-white">My Profile</h2>
            <button
              onClick={() => setIsOpen(false)}
              className="text-white hover:bg-white/20 p-1 rounded transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* User Info Section */}
          <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
            <div className="flex items-start space-x-4">
              <div className="w-12 h-12 rounded-full bg-gradient-to-r from-blue-600 to-teal-600 flex items-center justify-center text-white text-lg font-semibold">
                {user.name?.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-semibold text-gray-900">{user.name}</h3>
                <p className="text-sm text-gray-600 truncate">{user.email}</p>
                <div className="mt-3 space-y-1 text-sm text-gray-600">
                  <p><span className="font-semibold">Phone:</span> {user.phone}</p>
                  <p><span className="font-semibold">City:</span> {user.city}</p>
                  <p><span className="font-semibold">Address:</span> {user.address}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Clothes by Category */}
          <div className="px-6 py-4">
            <h3 className="text-md font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Image className="h-5 w-5" />
              My Uploaded Images
            </h3>

            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-2 text-sm text-gray-600">Loading images...</p>
              </div>
            ) : Object.keys(clothesByCategory).length === 0 ? (
              <div className="text-center py-8">
                <Image className="h-12 w-12 text-gray-300 mx-auto mb-2" />
                <p className="text-gray-600">No uploaded images yet</p>
                <p className="text-sm text-gray-500">Upload images when creating orders</p>
              </div>
            ) : (
              <div className="space-y-4">
                {Object.entries(clothesByCategory).map(([category, clothes]) => (
                  <div key={category} className="border border-gray-200 rounded-lg p-3">
                    <h4 className="text-sm font-semibold text-gray-700 mb-3 capitalize">
                      {category.replace(/_/g, ' ')} ({clothes.length})
                    </h4>
                    <div className="grid grid-cols-3 gap-2">
                      {clothes.map((cloth) => (
                        <div key={cloth.id} className="relative group">
                          <div className="relative rounded-lg overflow-hidden bg-gray-100 aspect-square">
                            <img
                              src={normalizeImageSrc(cloth.photoUrl)}
                              alt={category}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"%3E%3Cpath stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /%3E%3C/svg%3E';
                              }}
                            />
                            {/* Hover Overlay */}
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                              <button
                                onClick={() => handleDownloadImage(cloth.photoUrl)}
                                className="p-2 bg-white rounded-lg hover:bg-gray-100 transition-colors"
                                title="Download image"
                              >
                                <Download className="h-4 w-4 text-blue-600" />
                              </button>
                              <button
                                onClick={() => handleDeleteImage(cloth.id)}
                                disabled={deletingId === cloth.id}
                                className="p-2 bg-red-500 hover:bg-red-600 rounded-lg transition-colors disabled:opacity-50"
                                title="Delete image"
                              >
                                {deletingId === cloth.id ? (
                                  <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4 text-white" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="sticky bottom-0 px-6 py-4 border-t border-gray-200 bg-gray-50">
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors font-medium"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}

      {/* Overlay to close dropdown */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
};

export default UserProfile;
// update 41

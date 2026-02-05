import React from 'react';
import { X } from 'lucide-react';
import { normalizeImageSrc } from '../utils/imageHelpers';

const ImageModal = ({ isOpen, onClose, images = [], orderInfo = {} }) => {
  const normalizedImages = (images || []).map(normalizeImageSrc).filter(Boolean);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">All Clothing Images</h2>
            {orderInfo.orderId && (
              <p className="text-sm text-gray-600">Order #{String(orderInfo.orderId).slice(-6)}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="h-5 w-5 text-gray-600" />
          </button>
        </div>

        {/* Image Grid */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-100px)]">
          <div className="grid grid-cols-3 gap-4">
            {normalizedImages.map((img, idx) => (
              <div key={idx} className="rounded-lg overflow-hidden shadow-md">
                <img 
                  src={img} 
                  alt={`Clothing item ${idx + 1}`} 
                  className="w-full h-48 object-cover hover:scale-105 transition-transform cursor-pointer"
                  onClick={() => window.open(img, '_blank')}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ImageModal;
// update 32

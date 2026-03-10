import React from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { normalizeImageSrc } from '../utils/imageHelpers';

const SingleImageModal = ({ isOpen, onClose, images = [], currentIndex = 0, onIndexChange }) => {
  const normalizedImages = (images || []).map(normalizeImageSrc).filter(Boolean);
  
  if (!isOpen || normalizedImages.length === 0) return null;

  const safeIndex = Math.max(0, Math.min(currentIndex, normalizedImages.length - 1));
  const currentImage = normalizedImages[safeIndex];

  const handlePrevious = (e) => {
    e.stopPropagation();
    if (normalizedImages.length > 1) {
      const newIndex = (safeIndex - 1 + normalizedImages.length) % normalizedImages.length;
      onIndexChange(newIndex);
    }
  };

  const handleNext = (e) => {
    e.stopPropagation();
    if (normalizedImages.length > 1) {
      const newIndex = (safeIndex + 1) % normalizedImages.length;
      onIndexChange(newIndex);
    }
  };

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75"
      onClick={handleBackdropClick}
    >
      <div className="relative max-w-7xl max-h-[95vh] w-full h-full flex items-center justify-center p-4">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 bg-white/90 hover:bg-white text-gray-800 rounded-full p-2 shadow-lg transition-all hover:scale-110"
          aria-label="Close"
        >
          <X className="h-6 w-6" />
        </button>

        {/* Previous Button */}
        {normalizedImages.length > 1 && (
          <button
            onClick={handlePrevious}
            className="absolute left-4 top-1/2 -translate-y-1/2 z-10 bg-white/90 hover:bg-white text-gray-800 rounded-full p-3 shadow-lg transition-all hover:scale-110"
            aria-label="Previous image"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        {/* Image */}
        <div className="flex items-center justify-center w-full h-full">
          <img
            src={currentImage}
            alt={`Image ${safeIndex + 1} of ${normalizedImages.length}`}
            className="max-w-full max-h-[95vh] object-contain rounded-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>

        {/* Next Button */}
        {normalizedImages.length > 1 && (
          <button
            onClick={handleNext}
            className="absolute right-4 top-1/2 -translate-y-1/2 z-10 bg-white/90 hover:bg-white text-gray-800 rounded-full p-3 shadow-lg transition-all hover:scale-110"
            aria-label="Next image"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}

        {/* Image Counter */}
        {normalizedImages.length > 1 && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/60 text-white text-sm px-4 py-2 rounded-full">
            {safeIndex + 1} / {normalizedImages.length}
          </div>
        )}
      </div>
    </div>
  );
};

export default SingleImageModal;

// update 43

import React from 'react';
import { normalizeImageSrc } from '../utils/imageHelpers';

const ImageGrid = ({ images = [], onSeeMore }) => {
  const normalizedImages = (images || []).map(normalizeImageSrc).filter(Boolean);
  const imageCount = normalizedImages.length;

  if (imageCount === 0) {
    return (
      <div className="w-full h-24 sm:h-32 bg-gray-100 rounded-lg flex items-center justify-center">
        <p className="text-gray-400 text-sm">No images</p>
      </div>
    );
  }

  // Single image layout
  if (imageCount === 1) {
    return (
      <div className="w-full h-32 sm:h-48 rounded-lg overflow-hidden">
        <img 
          src={normalizedImages[0]} 
          alt="Clothing item" 
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  // Two images side by side
  if (imageCount === 2) {
    return (
      <div className="grid grid-cols-2 gap-2 h-32 sm:h-48">
        {normalizedImages.map((img, idx) => (
          <div key={idx} className="rounded-lg overflow-hidden">
            <img 
              src={img} 
              alt={`Clothing item ${idx + 1}`} 
              className="w-full h-full object-cover"
            />
          </div>
        ))}
      </div>
    );
  }

  // Three images: 2 in first row, 1 in second row
  if (imageCount === 3) {
    return (
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2 h-24 sm:h-32">
          {normalizedImages.slice(0, 2).map((img, idx) => (
            <div key={idx} className="rounded-lg overflow-hidden">
              <img 
                src={img} 
                alt={`Clothing item ${idx + 1}`} 
                className="w-full h-full object-cover"
              />
            </div>
          ))}
        </div>
        <div className="rounded-lg overflow-hidden h-24 sm:h-32">
          <img 
            src={normalizedImages[2]} 
            alt="Clothing item 3" 
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    );
  }

  // Four or more images: 2x2 grid with 3 images and "See more" overlay on 4th
  return (
    <div className="grid grid-cols-2 gap-2 h-32 sm:h-48">
      {normalizedImages.slice(0, 3).map((img, idx) => (
        <div key={idx} className="rounded-lg overflow-hidden">
          <img 
            src={img} 
            alt={`Clothing item ${idx + 1}`} 
            className="w-full h-full object-cover"
          />
        </div>
      ))}
      <div 
        className="rounded-lg overflow-hidden relative cursor-pointer group"
        onClick={onSeeMore}
      >
        <img 
          src={normalizedImages[3]} 
          alt="Clothing item 4" 
          className="w-full h-full object-cover group-hover:opacity-75 transition-opacity"
        />
        <div className="absolute inset-0 bg-black bg-opacity-50 group-hover:bg-opacity-60 flex items-center justify-center transition-all">
          <div className="text-center text-white">
            <p className="text-lg sm:text-2xl font-bold">+{imageCount - 3}</p>
            <p className="text-xs sm:text-sm">See more</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ImageGrid;
// update 30

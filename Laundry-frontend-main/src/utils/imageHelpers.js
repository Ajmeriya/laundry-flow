const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

// Normalize different image value shapes into a usable src URL
export const normalizeImageSrc = (img) => {
  if (!img) return '';

  // If the value is an object (e.g., Cloudinary response), drill into common fields
  if (typeof img === 'object') {
    const candidate = img.photoUrl || img.imageUrl || img.url || img.secure_url || img.path;
    return normalizeImageSrc(candidate);
  }

  if (typeof img !== 'string') return '';
  const trimmed = img.trim();
  if (!trimmed) return '';

  // Already a full or data/blob URL
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) return trimmed;

  // Strip stray quotes/brackets that may remain after parsing strings
  const cleaned = trimmed.replace(/^['"]+|['"]+$/g, '').replace(/^\[|\]$/g, '');

  // Base64 without prefix
  if (/^[A-Za-z0-9+/=]{100,}$/.test(cleaned)) {
    return `data:image/jpeg;base64,${cleaned}`;
  }

  // Relative path coming from backend (e.g., /uploads/...)
  const normalizedPath = cleaned.replace(/^\/+/, '');
  return `${API_BASE_URL}/${normalizedPath}`;
};
// update 34

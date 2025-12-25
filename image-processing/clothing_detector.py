"""
YOLOv8-based Clothing Detection System
Uses Ultralytics YOLOv8 for accurate object detection
Supports all laundry categories and rejects non-clothing items
"""

import io
from PIL import Image
import numpy as np

# Try to import YOLOv8
try:
    from ultralytics import YOLO
    YOLO_AVAILABLE = True
except ImportError as e:
    print(f"Warning: ultralytics not available ({e}). Please install: pip install ultralytics")
    YOLO_AVAILABLE = False
    YOLO = None

# All supported clothing categories
SUPPORTED_CATEGORIES = {
    'SHIRT': ['shirt', 'dress shirt', 'formal shirt', 'button shirt'],
    'T-SHIRT': ['t-shirt', 'tshirt', 'tee', 't shirt'],
    'SHORTS': ['shorts', 'short pants', 'bermuda'],
    'JACKET': ['jacket', 'coat', 'blazer', 'windbreaker'],
    'BLANKET': ['blanket', 'quilt', 'comforter', 'throw'],
    'PANT': ['pant', 'pants', 'trouser', 'trousers', 'jeans', 'jean'],
    'KURTI': ['kurti', 'kurta', 'tunic', 'top'],
    'SARI': ['sari', 'saree', 'sari cloth'],
    'BEDSHEETS': ['bedsheet', 'bed sheet', 'bed linen', 'sheet'],
    'GIRLS TOPS': ['top', 'girls top', 'blouse', 'shirt'],
    'OTHER': ['clothing', 'garment', 'apparel', 'textile']
}

# COCO class names (YOLOv8 uses COCO dataset)
COCO_CLASSES = [
    'person', 'bicycle', 'car', 'motorcycle', 'airplane', 'bus', 'train', 'truck', 'boat',
    'traffic light', 'fire hydrant', 'stop sign', 'parking meter', 'bench', 'bird', 'cat',
    'dog', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe', 'backpack',
    'umbrella', 'handbag', 'tie', 'suitcase', 'frisbee', 'skis', 'snowboard', 'sports ball',
    'kite', 'baseball bat', 'baseball glove', 'skateboard', 'surfboard', 'tennis racket',
    'bottle', 'wine glass', 'cup', 'fork', 'knife', 'spoon', 'bowl', 'banana', 'apple',
    'sandwich', 'orange', 'broccoli', 'carrot', 'hot dog', 'pizza', 'donut', 'cake',
    'chair', 'couch', 'potted plant', 'bed', 'dining table', 'toilet', 'tv', 'laptop',
    'mouse', 'remote', 'keyboard', 'cell phone', 'microwave', 'oven', 'toaster', 'sink',
    'refrigerator', 'book', 'clock', 'vase', 'scissors', 'teddy bear', 'hair drier',
    'toothbrush'
]

# Non-clothing items to reject (COCO class indices)
NON_CLOTHING_CLASSES = [
    'laptop', 'mouse', 'remote', 'keyboard', 'cell phone', 'tv', 'book', 'clock',
    'car', 'motorcycle', 'airplane', 'bus', 'train', 'truck', 'boat', 'bicycle',
    'bird', 'cat', 'dog', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe',
    'tree', 'potted plant', 'chair', 'couch', 'bed', 'dining table', 'toilet',
    'microwave', 'oven', 'toaster', 'sink', 'refrigerator', 'bottle', 'wine glass',
    'cup', 'fork', 'knife', 'spoon', 'bowl', 'banana', 'apple', 'sandwich', 'orange',
    'broccoli', 'carrot', 'hot dog', 'pizza', 'donut', 'cake', 'traffic light',
    'fire hydrant', 'stop sign', 'parking meter', 'bench', 'vase', 'scissors',
    'teddy bear', 'hair drier', 'toothbrush'
]

# Clothing-related items (person wearing clothes, accessories)
CLOTHING_RELATED_CLASSES = ['person', 'backpack', 'handbag', 'suitcase', 'tie']


class ClothingDetector:
    """
    YOLOv8-based clothing detection system
    Uses official Ultralytics YOLOv8 model for accurate object detection
    """
    
    def __init__(self, model_name='yolov8s.pt'):
        """
        Initialize YOLOv8 model
        
        Args:
            model_name: YOLOv8 model name (yolov8n.pt, yolov8s.pt, yolov8m.pt, etc.)
        """
        self.supported_categories = SUPPORTED_CATEGORIES
        self.model = None
        self.model_name = model_name
        
        if not YOLO_AVAILABLE:
            raise ImportError(
                "ultralytics package is required. Install it with: pip install ultralytics"
            )
        
        try:
            print(f"Loading YOLOv8 model: {model_name}...")
            print("   (First time will download weights automatically from Ultralytics)")
            self.model = YOLO(model_name)
            print(f"✅ YOLOv8 model loaded successfully!")
        except Exception as e:
            raise RuntimeError(f"Failed to load YOLOv8 model: {str(e)}")
    
    def detect_clothing(self, image_bytes, expected_category=None):
        """
        Main detection function using YOLOv8
        
        Args:
            image_bytes: Image file bytes
            expected_category: Expected clothing category (optional)
        
        Returns:
            dict: {
                'is_clothing': bool,
                'confidence': float,
                'detected_category': str or None,
                'reason': str,
                'rejection_reason': str or None
            }
        """
        try:
            # Basic image validation
            img = Image.open(io.BytesIO(image_bytes)).convert('RGB')
            width, height = img.size
            
            # Size check
            if width < 100 or height < 100:
                return {
                    'is_clothing': False,
                    'confidence': 0.0,
                    'detected_category': None,
                    'reason': 'Image too small. Please upload a higher resolution image.',
                    'rejection_reason': 'Image too small. Please upload a higher resolution image.'
                }
            
            # Run YOLOv8 detection
            results = self.model(img, verbose=False)
            
            if not results or len(results) == 0:
                # No detections - need to be STRICT here
                # Most non-clothing items (documents, plain backgrounds) won't be detected
                # So we should REJECT by default unless we have strong evidence it's clothing
                detected_category = expected_category or self._infer_category_from_image(img)
                
                # Additional check: if image is very uniform or looks like a document, reject
                img_array = np.array(img)
                contrast = np.std(img_array)
                aspect_ratio = height / width if width > 0 else 1
                
                # Very low contrast might indicate document or uniform background
                if contrast < 20:
                    return {
                        'is_clothing': False,
                        'confidence': 0.1,
                        'detected_category': None,
                        'reason': 'Image appears to be too uniform or may be a document. Please upload a clear photo of clothing items.',
                        'rejection_reason': 'Low contrast - possible document or uniform background'
                    }
                
                # Reject extreme aspect ratios (documents, IDs, etc.)
                if aspect_ratio > 2.5 or aspect_ratio < 0.4:
                    return {
                        'is_clothing': False,
                        'confidence': 0.1,
                        'detected_category': None,
                        'reason': 'Image aspect ratio suggests this may not be clothing. Please upload a photo of clothing items.',
                        'rejection_reason': 'Extreme aspect ratio - unlikely to be clothing'
                    }
                
                # STRICT: If no objects detected and image characteristics are ambiguous,
                # REJECT to prevent accepting documents, plain backgrounds, etc.
                # Only accept if we have a reasonable aspect ratio AND decent contrast
                if contrast < 30:
                    return {
                        'is_clothing': False,
                        'confidence': 0.2,
                        'detected_category': None,
                        'reason': 'Image does not appear to contain clothing. Please upload a clear photo of clothing items (shirt, pant, dress, etc.).',
                        'rejection_reason': 'No objects detected with low contrast - likely not clothing'
                    }
                
                # ULTRA STRICT: Default to REJECT when no objects detected
                # Only accept if we have VERY STRONG evidence it's clothing
                # Check for color diversity (clothing usually has varied colors, documents don't)
                unique_colors = len(np.unique(img_array.reshape(-1, 3), axis=0))
                color_diversity = unique_colors / (width * height)
                
                # Check for text-like patterns (documents/screenshots have many horizontal lines)
                gray = img.convert('L')
                gray_array = np.array(gray)
                
                # Calculate horizontal line density (text has many horizontal lines)
                horizontal_diff = np.diff(gray_array, axis=0)
                horizontal_lines = np.sum(np.abs(horizontal_diff) > 30)
                line_density = horizontal_lines / (width * height)
                
                # Check for uniform background (documents often have large uniform areas)
                edge_pixels = np.concatenate([
                    img_array[0:min(10, height//10), :].reshape(-1, 3),
                    img_array[max(0, height-10):, :].reshape(-1, 3),
                    img_array[:, 0:min(10, width//10)].reshape(-1, 3),
                    img_array[:, max(0, width-10):].reshape(-1, 3)
                ])
                bg_color = np.median(edge_pixels, axis=0)
                bg_similarity = np.mean(np.abs(img_array.astype(float) - bg_color), axis=2)
                uniform_bg_ratio = np.sum(bg_similarity < 20) / (width * height)
                
                # REJECT if it looks like a document/screenshot
                if line_density > 0.01 or uniform_bg_ratio > 0.5:
                    return {
                        'is_clothing': False,
                        'confidence': 0.1,
                        'detected_category': None,
                        'reason': 'Image appears to be a document, screenshot, or non-clothing item. Please upload a clear photo of clothing items only.',
                        'rejection_reason': 'Document/screenshot pattern detected'
                    }
                
                # ULTRA STRICT criteria: Need ALL of these to accept
                # - High contrast (>= 50, not just 40)
                # - Reasonable aspect ratio (0.7-1.5, narrower range)
                # - Good color diversity (> 0.02, not just 0.01)
                # - Low uniform background ratio (< 0.3)
                if (contrast >= 50 and 
                    0.7 <= aspect_ratio <= 1.5 and 
                    color_diversity > 0.02 and 
                    uniform_bg_ratio < 0.3):
                    return {
                        'is_clothing': True,
                        'confidence': 0.3,  # Very low confidence - no objects detected
                        'detected_category': detected_category,
                        'reason': f'No objects detected but image characteristics suggest clothing ({detected_category or "general clothing"})',
                        'rejection_reason': None
                    }
                else:
                    # REJECT - not enough evidence it's clothing
                    return {
                        'is_clothing': False,
                        'confidence': 0.1,
                        'detected_category': None,
                        'reason': 'Image does not appear to contain clothing. Please upload a clear photo of clothing items (shirt, pant, dress, etc.).',
                        'rejection_reason': f'No objects detected - insufficient evidence (contrast={contrast:.1f}, aspect={aspect_ratio:.2f}, colors={color_diversity:.4f})'
                    }
            
            # Process detections
            detections = results[0]
            detected_objects = []
            has_person = False
            has_non_clothing = False
            has_clothing_related = False
            max_confidence = 0.0
            
            # COCO class names
            class_names = detections.names
            
            for box in detections.boxes:
                class_id = int(box.cls[0])
                confidence = float(box.conf[0])
                class_name = class_names[class_id] if class_id < len(class_names) else f"class_{class_id}"
                
                detected_objects.append({
                    'class': class_name,
                    'confidence': confidence
                })
                
                max_confidence = max(max_confidence, confidence)
                
                # Check for person (person wearing clothes = clothing)
                if class_name == 'person':
                    has_person = True
                    has_clothing_related = True
                
                # Check for clothing-related items
                if class_name in CLOTHING_RELATED_CLASSES:
                    has_clothing_related = True
                
                # Check for non-clothing items
                if class_name in NON_CLOTHING_CLASSES:
                    has_non_clothing = True
            
            # Decision logic
            if has_non_clothing:
                # Reject if clear non-clothing items detected
                non_clothing_items = [obj['class'] for obj in detected_objects 
                                    if obj['class'] in NON_CLOTHING_CLASSES]
                return {
                    'is_clothing': False,
                    'confidence': max_confidence,
                    'detected_category': None,
                    'reason': f'Image contains non-clothing items: {", ".join(non_clothing_items)}. Please upload a photo of clothing items only.',
                    'rejection_reason': f'Non-clothing items detected: {", ".join(non_clothing_items)}'
                }
            
            if has_person:
                # Person detected = person wearing clothes = clothing
                detected_category = expected_category or 'OTHER'
                return {
                    'is_clothing': True,
                    'confidence': max_confidence if max_confidence > 0 else 0.8,
                    'detected_category': detected_category,
                    'reason': f'Person detected (wearing clothes). Accepted as clothing ({detected_category or "general clothing"})',
                    'rejection_reason': None
                }
            
            if has_clothing_related:
                # Clothing-related items (backpack, handbag, etc.) - likely clothing context
                detected_category = expected_category or 'OTHER'
                return {
                    'is_clothing': True,
                    'confidence': max_confidence if max_confidence > 0 else 0.7,
                    'detected_category': detected_category,
                    'reason': f'Clothing-related items detected. Accepted as clothing ({detected_category or "general clothing"})',
                    'rejection_reason': None
                }
            
            # No clear objects detected or only ambiguous objects
            # Be stricter: require positive evidence of clothing
            # Check image characteristics to determine if it's likely clothing
            detected_category = expected_category or self._infer_category_from_image(img)
            
            # Additional validation: check image characteristics
            img_array = np.array(img)
            contrast = np.std(img_array)
            width, height = img.size
            aspect_ratio = height / width if width > 0 else 1
            
            # Reject very low contrast images (likely documents or uniform backgrounds)
            if contrast < 25:
                return {
                    'is_clothing': False,
                    'confidence': 0.1,
                    'detected_category': None,
                    'reason': 'Image appears to be too uniform or may be a document. Please upload a clear photo of clothing items.',
                    'rejection_reason': 'Low contrast - possible document or uniform background'
                }
            
            # Reject extreme aspect ratios (likely documents or screenshots)
            if aspect_ratio > 2.0 or aspect_ratio < 0.5:
                return {
                    'is_clothing': False,
                    'confidence': 0.1,
                    'detected_category': None,
                    'reason': 'Image aspect ratio suggests this may not be clothing. Please upload a photo of clothing items.',
                    'rejection_reason': 'Extreme aspect ratio - unlikely to be clothing'
                }
            
            # ULTRA STRICT: Default to REJECT when no objects detected
            # Only accept if we have VERY STRONG evidence it's clothing
            
            # Check color diversity (clothing usually has varied colors, documents don't)
            unique_colors = len(np.unique(img_array.reshape(-1, 3), axis=0))
            color_diversity = unique_colors / (width * height)
            
            # Check for text-like patterns (documents/screenshots have many horizontal lines)
            gray = img.convert('L')
            gray_array = np.array(gray)
            horizontal_diff = np.diff(gray_array, axis=0)
            horizontal_lines = np.sum(np.abs(horizontal_diff) > 30)
            line_density = horizontal_lines / (width * height)
            
            # Check for uniform background (documents often have large uniform areas)
            edge_pixels = np.concatenate([
                img_array[0:min(10, height//10), :].reshape(-1, 3),
                img_array[max(0, height-10):, :].reshape(-1, 3),
                img_array[:, 0:min(10, width//10)].reshape(-1, 3),
                img_array[:, max(0, width-10):].reshape(-1, 3)
            ])
            bg_color = np.median(edge_pixels, axis=0)
            bg_similarity = np.mean(np.abs(img_array.astype(float) - bg_color), axis=2)
            uniform_bg_ratio = np.sum(bg_similarity < 20) / (width * height)
            
            # REJECT if it looks like a document/screenshot
            if line_density > 0.008 or uniform_bg_ratio > 0.4:
                return {
                    'is_clothing': False,
                    'confidence': 0.1,
                    'detected_category': None,
                    'reason': 'Image appears to be a document, screenshot, or non-clothing item. Please upload a clear photo of clothing items only.',
                    'rejection_reason': 'Document/screenshot pattern detected (high line density or uniform background)'
                }
            
            # ULTRA STRICT criteria: Need ALL of these to accept
            # - High contrast (>= 50, not 40)
            # - Reasonable aspect ratio (0.7-1.5, narrower than 0.6-1.8)
            # - Good color diversity (> 0.02, not 0.01)
            # - Low uniform background ratio (< 0.3)
            # - Low line density (< 0.005)
            if (contrast >= 50 and 
                0.7 <= aspect_ratio <= 1.5 and 
                color_diversity > 0.02 and 
                uniform_bg_ratio < 0.3 and
                line_density < 0.005):
                return {
                    'is_clothing': True,
                    'confidence': 0.3,  # Very low confidence - no objects detected
                    'detected_category': detected_category,
                    'reason': f'No objects detected but image characteristics suggest clothing ({detected_category or "general clothing"})',
                    'rejection_reason': None
                }
            else:
                # REJECT - not enough evidence it's clothing
                return {
                    'is_clothing': False,
                    'confidence': 0.1,
                    'detected_category': None,
                    'reason': 'Image does not appear to contain clothing. Please upload a clear photo of clothing items (shirt, pant, dress, etc.).',
                    'rejection_reason': f'No objects detected - insufficient evidence (contrast={contrast:.1f}, aspect={aspect_ratio:.2f}, colors={color_diversity:.4f}, lines={line_density:.4f})'
                }
            
        except Exception as e:
            return {
                'is_clothing': False,
                'confidence': 0.0,
                'detected_category': None,
                'reason': f'Error analyzing image: {str(e)}',
                'rejection_reason': f'Processing error: {str(e)}'
            }
    
    def _infer_category_from_image(self, img):
        """
        Infer clothing category from image characteristics
        Used when YOLOv8 doesn't detect specific objects
        """
        width, height = img.size
        aspect_ratio = height / width if width > 0 else 1
        
        # Long items (pants, saris)
        if aspect_ratio > 1.3:
            return 'PANT'
        
        # Square-ish (shirts, t-shirts, tops)
        if 0.8 < aspect_ratio < 1.3:
            return 'SHIRT'
        
        # Wide items (bedsheets, blankets)
        if aspect_ratio < 0.8:
            return 'BEDSHEETS'
        
        return 'OTHER'


# Global detector instance
_detector = None

def get_detector(model_name='yolov8s.pt'):
    """
    Get or create detector instance
    
    Args:
        model_name: YOLOv8 model name (default: 'yolov8s.pt')
    
    Returns:
        ClothingDetector instance
    """
    global _detector
    if _detector is None:
        _detector = ClothingDetector(model_name=model_name)
    return _detector
// update 18

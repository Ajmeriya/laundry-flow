from flask import Flask, request, jsonify
from PIL import Image, ImageFilter, ImageEnhance
import io
import os
from dotenv import load_dotenv
import cloudinary
import cloudinary.uploader
from flask_cors import CORS
import numpy as np
from collections import Counter

# PyTorch is now handled by ultralytics (YOLOv8) - no need to import separately

# Try to import rembg, but make it optional
try:
    from rembg import remove as rembg_remove
    REMBG_AVAILABLE = True
except ImportError as e:
    print(f"Warning: rembg not available ({e}). Background removal will use fallback method.")
    REMBG_AVAILABLE = False
    rembg_remove = None

# ===============================
# Load Environment Variables
# ===============================
load_dotenv()

CLOUD_NAME = os.getenv("CLOUDINARY_CLOUD_NAME")
API_KEY = os.getenv("CLOUDINARY_API_KEY")
API_SECRET = os.getenv("CLOUDINARY_API_SECRET")

if not CLOUD_NAME or not API_KEY or not API_SECRET:
    raise RuntimeError("Cloudinary environment variables are missing")

# ===============================
# Flask App
# ===============================
app = Flask(__name__)
# Enable CORS for frontend and backend requests
CORS(app, resources={
    r"/*": {
        "origins": ["http://localhost:8080", "http://localhost:5173", "http://localhost:3000"],
        "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization"]
    }
})

# ===============================
# Cloudinary Configuration
# ===============================
cloudinary.config(
    cloud_name=CLOUD_NAME,
    api_key=API_KEY,
    api_secret=API_SECRET,
    secure=True
)

# ===============================
# YOLOv8 Clothing Detection System
# ===============================

from clothing_detector import get_detector

print("✅ YOLOv8 Clothing Detection System")
print("   Model: yolov8s.pt (will be loaded on first use)")
print("   Supports: Shirt, T-Shirt, Shorts, Jacket, Blanket, Pant, Kurti, Sari, Bedsheets, Girls Tops")

def _analyze_image_basic_old(image_bytes):
    """
    Basic image analysis without ML model to detect obvious non-clothing items.
    Uses heuristics like aspect ratio, color distribution, and edge patterns.
    """
    try:
        img = Image.open(io.BytesIO(image_bytes)).convert('RGB')
        width, height = img.size
        
        # Convert to numpy array for analysis
        img_array = np.array(img)
        
        total_pixels = width * height
        
        # 1. Size check first
        if width < 100 or height < 100:
            return {'is_clothing': False, 'confidence': 0.0, 'reason': 'Image too small. Please upload a higher resolution image.'}
        
        # 2. Aspect ratio check - clothing items are usually more square/rectangular
        # Documents/cards are often portrait (tall), clothing is more balanced
        aspect_ratio = height / width if width > 0 else 1
        
        # Stricter: Reject very tall images (aspect ratio > 2.0) - likely documents, cards, buildings
        # But allow moderate portrait orientation for clothing
        if aspect_ratio > 2.0:
            return {'is_clothing': False, 'confidence': 0.1, 'reason': 'Image is too tall (likely a document, ID card, or building). Please upload a photo of clothing items.'}
        
        # Stricter: Reject very wide images (aspect ratio < 0.6) - likely landscapes
        if aspect_ratio < 0.6:
            return {'is_clothing': False, 'confidence': 0.1, 'reason': 'Image is too wide (likely a landscape). Please upload a photo of clothing items.'}
        
        # 3. Convert to grayscale for analysis
        img_gray = img.convert('L')
        gray_array = np.array(img_gray)
        contrast = np.std(gray_array)  # Calculate contrast early
        
        # Check for document-like aspect ratio - VERY lenient
        # Only reject if it's VERY tall AND has EXTREMELY high contrast (documents)
        if 1.8 < aspect_ratio <= 2.5:
            # Only reject if it has VERY strong document characteristics
            if contrast > 70:  # Extremely high contrast in portrait orientation suggests document
                return {'is_clothing': False, 'confidence': 0.1, 'reason': 'Image appears to be a document or ID card (very tall format with extremely high contrast). Please upload a photo of clothing items.'}
        
        # 4. Edge detection for document detection
        edges = img_gray.filter(ImageFilter.FIND_EDGES)
        edges_array = np.array(edges)
        edge_density = np.sum(edges_array > 50) / total_pixels
        
        # Documents have many horizontal and vertical edges (text lines, borders)
        horizontal_diff = np.diff(gray_array, axis=0)
        vertical_diff = np.diff(gray_array, axis=1)
        horizontal_lines = np.sum(np.abs(horizontal_diff) > 40)
        vertical_lines = np.sum(np.abs(vertical_diff) > 40)
        line_density = (horizontal_lines + vertical_lines) / (width * height * 2)
        
        # Get color information for document detection
        colors = img_array.reshape(-1, 3)
        sample_colors = colors[::10]
        color_counts = Counter(map(tuple, sample_colors))
        most_common_color = color_counts.most_common(1)[0][0]
        r, g, b = most_common_color
        is_white_bg = r > 220 and g > 220 and b > 220
        dominant_ratio = color_counts.most_common(1)[0][1] / len(sample_colors)
        
        # Document/Card Detection - ONLY reject VERY OBVIOUS documents
        # Made MUCH more lenient - only reject clear document characteristics
        
        # Primary document detection: High contrast + MANY edges + MANY lines + white background
        # This combination is almost never clothing
        if contrast > 55 and edge_density > 0.15 and line_density > 0.005 and is_white_bg:
            return {'is_clothing': False, 'confidence': 0.05, 'reason': 'Image appears to be a document or flyer (high contrast, many lines, white background). Please upload a photo of clothing items only.'}
        
        # Document check: High contrast + structured patterns (documents/flyers have this)
        if contrast > 50:  # High contrast
            if edge_density > 0.12 and line_density > 0.004:  # Combined with structured edges and lines
                # Check for structured layout (documents have rectangular sections)
                # Calculate horizontal and vertical line density separately
                horizontal_line_ratio = horizontal_lines / (width * height)
                vertical_line_ratio = vertical_lines / (width * height)
                # Documents have both horizontal and vertical lines (text + borders)
                if horizontal_line_ratio > 0.002 and vertical_line_ratio > 0.001:
                    return {'is_clothing': False, 'confidence': 0.05, 'reason': 'Image appears to be a document or flyer (structured layout with high contrast). Please upload a photo of clothing items only.'}
        
        # Strong document indicator: High contrast + white background + MANY text-like lines
        # Made stricter to catch flyers
        if contrast > 50 and is_white_bg and line_density > 0.004 and dominant_ratio > 0.4:
            return {'is_clothing': False, 'confidence': 0.05, 'reason': 'Image appears to be a document or flyer (white background with high contrast and text patterns). Please upload a photo of clothing items only.'}
        
        # Flyer/document detection: Structured sections with high contrast
        # Documents/flyers have distinct rectangular sections (header, body, footer)
        if contrast > 45 and edge_density > 0.10:
            # Check for many horizontal lines (text lines) and vertical lines (columns/borders)
            if horizontal_lines > total_pixels * 0.02 and vertical_lines > total_pixels * 0.01:
                # If it also has white/light background, it's likely a document
                if is_white_bg or dominant_ratio > 0.4:
                    return {'is_clothing': False, 'confidence': 0.05, 'reason': 'Image appears to be a document or promotional flyer (structured layout with text). Please upload a photo of clothing items only.'}
        
        # 5. Document/Flyer Detection - Check for structured rectangular sections
        # Documents and flyers have distinct rectangular sections (header, body, footer)
        # Check for strong horizontal and vertical lines that form rectangles
        if contrast > 45:
            # Calculate ratio of horizontal to vertical lines
            # Documents have both (text lines + borders/columns)
            horizontal_line_ratio = horizontal_lines / total_pixels
            vertical_line_ratio = vertical_lines / total_pixels
            
            # Documents/flyers have structured rectangular sections
            # Check if there are many horizontal lines (text) AND vertical lines (columns/borders)
            if horizontal_line_ratio > 0.015 and vertical_line_ratio > 0.008:
                # If it also has white/light background, it's definitely a document/flyer
                if is_white_bg or dominant_ratio > 0.35:
                    return {'is_clothing': False, 'confidence': 0.05, 'reason': 'Image appears to be a document or promotional flyer (structured rectangular sections with text). Please upload a photo of clothing items only.'}
        
        # 5b. QR Code Detection - Check for square patterns in center region
        center_y, center_x = height // 2, width // 2
        sample_size = min(width, height) // 3
        y_start = max(0, center_y - sample_size)
        y_end = min(height, center_y + sample_size)
        x_start = max(0, center_x - sample_size)
        x_end = min(width, center_x + sample_size)
        
        if y_end > y_start and x_end > x_start:
            sample_region = gray_array[y_start:y_end, x_start:x_end]
            if sample_region.size > 0:
                # Check for checkerboard-like patterns (QR codes have this)
                sample_contrast = np.std(sample_region)
                if sample_contrast > 75:  # Very high contrast in center suggests QR code
                    # Check for square patterns
                    edges_sample = np.abs(np.diff(sample_region, axis=0)) + np.abs(np.diff(sample_region, axis=1))
                    if edges_sample.size > 0:
                        square_pattern_score = np.sum(edges_sample > 50) / edges_sample.size
                        if square_pattern_score > 0.25:
                            return {'is_clothing': False, 'confidence': 0.05, 'reason': 'Image appears to contain a QR code or barcode. Please upload a photo of clothing items only.'}
        
        # 6. Color analysis - clothing typically has more varied colors
        unique_colors = len(np.unique(colors, axis=0))
        color_diversity = unique_colors / total_pixels
        
        # Made stricter: Reject uniform colors with high contrast (documents/flyers)
        if color_diversity < 0.015:  # Less than 1.5% unique colors (uniform)
            # Reject if it also has high contrast and structured patterns (documents have this)
            if contrast > 50 and (edge_density > 0.12 or line_density > 0.003):
                return {'is_clothing': False, 'confidence': 0.2, 'reason': 'Image has uniform colors with high contrast and structured patterns (likely a document or flyer). Please upload a photo of clothing items.'}
            # Otherwise, allow it (might be clothing on uniform background)
        
        # 7. Edge density check - VERY lenient for clothing
        # Clothing can have folds and patterns that create edges
        # Only reject EXTREMELY high edge density (documents/cards)
        if edge_density > 0.40:  # Extremely high edge density (almost always documents)
            return {'is_clothing': False, 'confidence': 0.15, 'reason': 'Image has extremely many sharp edges (likely a document or card). Please upload a photo of clothing items.'}
        
        # 8. Dominant color check - VERY lenient
        # Clothing can be on white/light backgrounds
        # Only reject if it's CLEARLY a document (white background + very high contrast + many text lines)
        is_light_color = r > 200 and g > 200 and b > 200
        
        # Only reject if ALL document characteristics are present strongly
        if dominant_ratio > 0.70 and is_light_color and contrast > 65 and line_density > 0.007:
            return {'is_clothing': False, 'confidence': 0.05, 'reason': 'Image has a dominant white background with very high contrast and many text lines (likely a document or card). Please upload a photo of clothing items.'}
        
        # 9. Check for text-like patterns - Made stricter to catch documents/flyers
        # Documents have many horizontal lines (text) and vertical lines (columns/borders)
        if contrast > 50 and edge_density > 0.12:
            # Check for horizontal line patterns (text lines)
            horizontal_line_ratio = horizontal_lines / total_pixels
            vertical_line_ratio = vertical_lines / total_pixels
            # Documents have both horizontal (text) and vertical (columns/borders) lines
            if horizontal_line_ratio > 0.02 and vertical_line_ratio > 0.008:
                return {'is_clothing': False, 'confidence': 0.05, 'reason': 'Image appears to contain text or document patterns (structured layout). Please upload a photo of clothing items only.'}
            # Or just many horizontal lines (text-heavy documents)
            if horizontal_line_ratio > 0.03:
                return {'is_clothing': False, 'confidence': 0.05, 'reason': 'Image appears to contain text or document patterns. Please upload a photo of clothing items only.'}
        
        # 10. Green color dominance (likely grass/landscape)
        green_mask = (img_array[:, :, 1] > img_array[:, :, 0]) & (img_array[:, :, 1] > img_array[:, :, 2])
        green_ratio = np.sum(green_mask) / total_pixels
        if green_ratio > 0.35:  # More than 35% green pixels
            return {'is_clothing': False, 'confidence': 0.15, 'reason': 'Image contains too much green (likely grass or landscape). Please upload a photo of clothing items.'}
        
        # 11. Blue color dominance (likely sky)
        blue_mask = (img_array[:, :, 2] > img_array[:, :, 0]) & (img_array[:, :, 2] > img_array[:, :, 1])
        blue_ratio = np.sum(blue_mask) / total_pixels
        if blue_ratio > 0.45:  # More than 45% blue pixels
            return {'is_clothing': False, 'confidence': 0.15, 'reason': 'Image contains too much blue (likely sky). Please upload a photo of clothing items.'}
        
        # 12. Check for very dark images (likely not clothing)
        avg_brightness = np.mean(gray_array)
        if avg_brightness < 30:  # Very dark
            return {'is_clothing': False, 'confidence': 0.1, 'reason': 'Image is too dark. Please ensure good lighting when photographing clothing items.'}
        
        # 13. Check for very bright/overexposed images
        if avg_brightness > 240:  # Very bright/overexposed
            return {'is_clothing': False, 'confidence': 0.1, 'reason': 'Image is overexposed. Please ensure proper lighting when photographing clothing items.'}
        
        # If passes all checks, likely clothing (but low confidence without ML)
        return {'is_clothing': True, 'confidence': 0.6, 'reason': 'Basic analysis suggests clothing'}
        
    except Exception as e:
        print(f"Error in basic image analysis: {e}")
        return {'is_clothing': False, 'confidence': 0.0, 'reason': f'Error analyzing image: {str(e)}'}

def _is_clothing_image_old(image_bytes, confidence_threshold=0.3):
    """
    Use ML model to detect if the image contains clothing.
    
    Args:
        image_bytes: Image file bytes
        confidence_threshold: Minimum confidence to consider as clothing
    
    Returns:
        dict: {'is_clothing': bool, 'confidence': float, 'top_classes': list}
    """
    model, transform = get_model()
    
    if model is None:
        # Fallback: use basic image analysis
        result = analyze_image_basic(image_bytes)
        reason = result.get('reason', 'Basic analysis')
        return {
            'is_clothing': result['is_clothing'],
            'confidence': result['confidence'],
            'top_classes': [{'class': reason, 'confidence': result['confidence']}]
        }
    
    try:
        # Load and preprocess image
        img = Image.open(io.BytesIO(image_bytes)).convert('RGB')
        
        # Apply transforms
        img_tensor = transform(img).unsqueeze(0)  # Add batch dimension
        
        # Run inference
        with torch.no_grad():
            outputs = model(img_tensor)
            probabilities = torch.nn.functional.softmax(outputs[0], dim=0)
            
        # Get top 5 predictions
        top5_prob, top5_indices = torch.topk(probabilities, 5)
        
        # Load class labels
        classes = load_imagenet_classes()
        
        # Check if any top predictions are clothing-related
        clothing_score = 0.0
        top_classes_list = []
        
        for i in range(5):
            idx = top5_indices[i].item()
            prob = top5_prob[i].item()
            class_name = classes[idx] if classes and idx < len(classes) else f"class_{idx}"
            
            top_classes_list.append({
                'class': class_name,
                'confidence': prob
            })
            
            # Check if it's clothing-related
            class_lower = class_name.lower()
            
            # Check for clothing keywords
            clothing_keywords = [
                'shirt', 't-shirt', 'jersey', 'top', 'blouse',
                'pant', 'trouser', 'jean', 'short',
                'dress', 'gown', 'skirt', 'sari',
                'jacket', 'coat', 'sweater', 'hoodie',
                'underwear', 'bra', 'bikini', 'swimsuit',
                'sock', 'shoe', 'boot', 'sandal',
                'hat', 'cap', 'helmet',
                'bag', 'backpack', 'purse', 'handbag',
                'towel', 'blanket', 'sheet', 'curtain'
            ]
            
            is_clothing_keyword = any(keyword in class_lower for keyword in clothing_keywords)
            
            # Check for non-clothing keywords
            is_non_clothing = any(keyword in class_lower for keyword in NON_CLOTHING_KEYWORDS)
            
            if is_clothing_keyword and not is_non_clothing:
                clothing_score += prob
            elif is_non_clothing:
                clothing_score -= prob * 0.5  # Penalize non-clothing items
        
        # Determine if it's clothing
        is_clothing = clothing_score >= confidence_threshold
        
        return {
            'is_clothing': is_clothing,
            'confidence': min(max(clothing_score, 0.0), 1.0),
            'top_classes': top_classes_list
        }
        
    except Exception as e:
        print(f"Error in clothing detection: {e}")
        # On error, do basic validation
        try:
            img = Image.open(io.BytesIO(image_bytes))
            width, height = img.size
            if width < 100 or height < 100:
                return {'is_clothing': False, 'confidence': 0.0, 'top_classes': []}
            return {'is_clothing': True, 'confidence': 0.5, 'top_classes': []}
        except:
            return {'is_clothing': False, 'confidence': 0.0, 'top_classes': []}

def _validate_clothing_type_old(image_bytes, expected_type):
    """
    Validate if the image matches a specific clothing type.
    
    Args:
        image_bytes: Image file bytes
        expected_type: Expected clothing type (e.g., 'SHIRT', 'PANT', etc.)
    
    Returns:
        dict: {'valid': bool, 'confidence': float, 'message': str, 'detected_type': str}
    """
    try:
        # First check if it's clothing at all
        clothing_check = is_clothing_image(image_bytes)
        
        if not clothing_check['is_clothing']:
            top_class = 'unknown'
            reason = 'Unknown'
            
            if clothing_check['top_classes']:
                if isinstance(clothing_check['top_classes'][0], dict):
                    top_class = clothing_check['top_classes'][0].get('class', 'unknown')
                    reason = top_class
                else:
                    top_class = str(clothing_check['top_classes'][0])
                    reason = top_class
            
            return {
                'valid': False,
                'confidence': clothing_check['confidence'],
                'message': f'❌ Image does not appear to be clothing. {reason}. Please upload a photo of clothing items only (shirt, pant, dress, etc.).',
                'detected_type': top_class
            }
        
        # Basic size check
        img = Image.open(io.BytesIO(image_bytes))
        width, height = img.size
        if width < 100 or height < 100:
            return {
                'valid': False,
                'confidence': 0.0,
                'message': 'Image too small. Please upload a higher resolution image.',
                'detected_type': None
            }
        
        # For now, if it's clothing, accept it
        # In future, you can add specific type matching here
        expected_lower = expected_type.lower() if expected_type else ''
        
        # Map expected types to common variations
        type_mapping = {
            'shirt': ['shirt', 't-shirt', 'tshirt', 'top', 'jersey', 'blouse'],
            'pant': ['pant', 'pants', 'trouser', 'jeans', 'trousers'],
            't-shirt': ['shirt', 't-shirt', 'tshirt', 'top', 'jersey'],
            'kurti': ['dress', 'gown', 'kurti', 'top'],
            'jacket': ['jacket', 'coat', 'blazer'],
            'bedsheet': ['sheet', 'bedspread', 'blanket'],
            'blanket': ['blanket', 'quilt', 'comforter'],
        }
        
        # Check if detected classes match expected type
        detected_types = [cls['class'].lower() for cls in clothing_check['top_classes']]
        expected_variations = type_mapping.get(expected_lower, [expected_lower])
        
        matches_type = any(
            any(variation in detected for detected in detected_types)
            for variation in expected_variations
        )
        
        if matches_type or expected_lower == '':
            detected_type = 'clothing'
            if clothing_check['top_classes']:
                if isinstance(clothing_check['top_classes'][0], dict):
                    detected_type = clothing_check['top_classes'][0].get('class', 'clothing')
                else:
                    detected_type = str(clothing_check['top_classes'][0])
            
            return {
                'valid': True,
                'confidence': clothing_check['confidence'],
                'message': f'✅ Image validated as clothing ({expected_type if expected_type else "clothing"})',
                'detected_type': detected_type
            }
        else:
            detected = 'unknown'
            if clothing_check['top_classes']:
                if isinstance(clothing_check['top_classes'][0], dict):
                    detected = clothing_check['top_classes'][0].get('class', 'unknown')
                else:
                    detected = str(clothing_check['top_classes'][0])
            
            return {
                'valid': True,  # Still valid if it's clothing, even if type doesn't match exactly
                'confidence': clothing_check['confidence'] * 0.8,
                'message': f'✅ Image is clothing (detected: {detected}). Expected: {expected_type}',
                'detected_type': detected
            }
        
    except Exception as e:
        return {
            'valid': False,
            'confidence': 0.0,
            'message': f'Error validating image: {str(e)}',
            'detected_type': None
        }

# ===============================
# Image Processing
# ===============================
def remove_bg_simple(image_bytes, bg_color=(245, 245, 245)):
    """
    Improved background removal using color-based segmentation and edge detection
    Fallback when rembg is not available
    Uses advanced image processing techniques for better results
    """
    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        img_array = np.array(img)
        height, width = img_array.shape[:2]
        
        # Method 1: Color-based background removal
        # Assume background is usually at the edges and has similar colors
        # Sample edge pixels to determine background color
        edge_pixels = []
        edge_width = min(20, width // 10, height // 10)  # Sample from edges
        
        # Top edge
        edge_pixels.extend(img_array[0:edge_width, :].reshape(-1, 3))
        # Bottom edge
        edge_pixels.extend(img_array[height-edge_width:, :].reshape(-1, 3))
        # Left edge
        edge_pixels.extend(img_array[:, 0:edge_width].reshape(-1, 3))
        # Right edge
        edge_pixels.extend(img_array[:, width-edge_width:].reshape(-1, 3))
        
        edge_pixels = np.array(edge_pixels)
        
        # Calculate dominant background color (median of edge pixels)
        bg_color_estimate = np.median(edge_pixels, axis=0).astype(np.uint8)
        
        # Create mask: pixels similar to background color
        # Calculate color distance for each pixel
        color_diff = np.abs(img_array.astype(np.float32) - bg_color_estimate)
        color_distance = np.sqrt(np.sum(color_diff ** 2, axis=2))
        
        # Threshold: pixels with low color distance are likely background
        threshold = np.percentile(color_distance, 30)  # Top 30% most different = foreground
        
        # Create mask (1 = foreground, 0 = background)
        mask = (color_distance > threshold).astype(np.uint8) * 255
        
        # Apply morphological operations to clean up mask
        try:
            from scipy import ndimage
            # Remove small noise
            mask = ndimage.binary_opening(mask > 127, structure=np.ones((3, 3))).astype(np.uint8) * 255
            # Fill holes
            mask = ndimage.binary_closing(mask > 127, structure=np.ones((5, 5))).astype(np.uint8) * 255
        except ImportError:
            # If scipy not available, use PIL filters
            mask_img = Image.fromarray(mask).convert("L")
            mask_img = mask_img.filter(ImageFilter.MedianFilter(size=3))
            mask = np.array(mask_img)
        except Exception as e:
            print(f"Warning: Could not apply morphological operations: {e}")
            # Continue with mask as-is
        
        # Create RGBA image with transparency
        rgba = np.zeros((height, width, 4), dtype=np.uint8)
        rgba[:, :, :3] = img_array
        rgba[:, :, 3] = mask  # Alpha channel
        
        # Convert to PIL Image
        final_image = Image.fromarray(rgba, 'RGBA')
        
        # Add solid background
        background = Image.new("RGBA", final_image.size, bg_color + (255,))
        final_image = Image.alpha_composite(background, final_image).convert("RGB")
        
        print("✅ Using improved fallback background removal method")
        
        return final_image
    except Exception as e:
        print(f"⚠️  Error in advanced background removal, using simple method: {e}")
        # Fallback to simple method
        try:
            img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
            background = Image.new("RGB", img.size, bg_color)
            # Use a more aggressive blend to reduce background visibility
            final_image = Image.blend(img, background, 0.3)
            return final_image
        except Exception as e2:
            print(f"Error in simple fallback: {e2}")
            # Last resort: return original
            return Image.open(io.BytesIO(image_bytes)).convert("RGB")

def remove_bg_and_add_background(image_bytes, bg_color=(245, 245, 245)):
    """
    Removes background and adds solid background color
    Best for clothes visibility
    Uses rembg if available, otherwise falls back to simple method
    """
    
    if REMBG_AVAILABLE and rembg_remove:
        try:
            # Use rembg for high-quality background removal
            print("🔄 Using rembg for background removal...")
            removed_bg = rembg_remove(image_bytes)
            
            if removed_bg is None or len(removed_bg) == 0:
                raise ValueError("rembg returned empty result")
            
            # Load transparent image
            img = Image.open(io.BytesIO(removed_bg)).convert("RGBA")
            
            # Solid background
            background = Image.new("RGBA", img.size, bg_color + (255,))
            
            # Merge: composite the transparent image on the background
            final_image = Image.alpha_composite(background, img).convert("RGB")
            print("✅ Background removed successfully using rembg")
            
            # Save to buffer
            buffer = io.BytesIO()
            final_image.save(buffer, format="JPEG", quality=85, optimize=True)
            buffer.seek(0)
            print(f"✅ Image processed and compressed. Size: {len(buffer.getvalue())} bytes")
            return buffer
        except Exception as e:
            print(f"❌ Error using rembg: {e}")
            print("   Falling back to improved background removal method...")
            import traceback
            traceback.print_exc()
            final_image = remove_bg_simple(image_bytes, bg_color)
    else:
        # Use improved fallback method
        print("⚠️  rembg not available - using improved fallback background removal method")
        final_image = remove_bg_simple(image_bytes, bg_color)
    
    # Compress and save to memory
    buffer = io.BytesIO()
    # Optimize quality for smaller file size while maintaining good quality
    final_image.save(buffer, format="JPEG", quality=85, optimize=True)
    buffer.seek(0)

    return buffer


# ===============================
# Image Validation
# ===============================
def validate_image_type(image_bytes, expected_type):
    """
    Validate if the image matches the expected clothing type using advanced detector.
    
    Args:
        image_bytes: Image file bytes
        expected_type: Expected clothing type (e.g., 'SHIRT', 'PANT', etc.)
    
    Returns:
        dict: {'valid': bool, 'confidence': float, 'message': str, 'detected_type': str}
    """
    try:
        detector = get_detector()
        if detector is None:
            raise RuntimeError("Clothing detector not available. Please ensure ultralytics is installed.")
        
        result = detector.detect_clothing(image_bytes, expected_type)
        
        if result['is_clothing']:
            return {
                'valid': True,
                'confidence': result['confidence'],
                'message': result['reason'],
                'detected_type': result['detected_category']
            }
        else:
            return {
                'valid': False,
                'confidence': result['confidence'],
                'message': result['rejection_reason'] or result['reason'],
                'detected_type': None
            }
    except Exception as e:
        import traceback
        print(f"❌ ERROR in validate_image_type: {e}")
        traceback.print_exc()
        raise


# ===============================
# API Endpoints
# ===============================

@app.route("/health", methods=["GET"])
def health():
    """Health check endpoint"""
    try:
        detector = get_detector()
        model_loaded = detector is not None and detector.model is not None
    except:
        model_loaded = False
    return jsonify({
        "status": "healthy",
        "model_loaded": model_loaded,
        "model_type": "YOLOv8 (yolov8s.pt)"
    }), 200

@app.route("/validate-image", methods=["POST"])
def validate_image():
    """
    Validate if uploaded image matches the expected clothing type
    """
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400
    
    file = request.files["file"]
    expected_type = request.form.get("type", "").upper()
    
    try:
        image_bytes = file.read()
        validation_result = validate_image_type(image_bytes, expected_type)
        
        return jsonify(validation_result), 200
        
    except Exception as e:
        return jsonify({"error": str(e), "valid": False}), 500


@app.route("/process-image", methods=["POST"])
def process_image():
    """
    Process image: validate (using ML), remove background, compress, and upload to Cloudinary
    """
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400

    file = request.files["file"]
    expected_type = request.form.get("type", "").upper()

    try:
        image_bytes = file.read()
        
        # Step 1: ALWAYS validate image type using ML model (even without expected_type)
        # This ensures non-clothing images are rejected
        print(f"\n{'='*60}")
        print(f"🔍 VALIDATING IMAGE")
        print(f"{'='*60}")
        print(f"Expected type: {expected_type}")
        print(f"Image size: {len(image_bytes)} bytes")
        
        validation_result = validate_image_type(image_bytes, expected_type)
        print(f"Validation result: valid={validation_result.get('valid')}, confidence={validation_result.get('confidence')}")
        print(f"Message: {validation_result.get('message')}")
        
        if not validation_result.get("valid", False):
            error_msg = validation_result.get("message") or validation_result.get("rejection_reason") or "Image validation failed"
            print(f"\n❌ IMAGE VALIDATION FAILED")
            print(f"Reason: {error_msg}")
            print(f"Confidence: {validation_result.get('confidence', 0.0)}")
            print(f"{'='*60}\n")
            return jsonify({
                "error": error_msg,
                "valid": False,
                "confidence": validation_result.get("confidence", 0.0),
                "detected_type": validation_result.get("detected_type"),
                "rejection_reason": validation_result.get("message") or error_msg
            }), 400
        
        print(f"\n✅ IMAGE VALIDATION PASSED")
        print(f"Detected type: {validation_result.get('detected_type')}")
        print(f"Confidence: {validation_result.get('confidence')}")
        print(f"{'='*60}\n")
        
        # Step 2: Process image (remove background, add custom background, compress)
        # IMPORTANT: Background removal happens BEFORE Cloudinary upload
        print(f"Processing image: Removing background... (rembg available: {REMBG_AVAILABLE})")
        processed_image = remove_bg_and_add_background(
            image_bytes,
            bg_color=(245, 245, 245)  # light gray (best for clothes)
        )
        print("Background removal completed. Uploading to Cloudinary...")

        # Step 3: Upload processed image (with background removed) to Cloudinary
        upload_result = cloudinary.uploader.upload(
            processed_image,
            folder="laundry-items",
            resource_type="image",
            format="jpg",
            transformation=[
                {"quality": "auto", "fetch_format": "auto"}  # Auto optimize
            ]
        )
        print(f"✅ Image uploaded to Cloudinary: {upload_result.get('secure_url', 'N/A')[:50]}...")

        return jsonify({
            "imageUrl": upload_result["secure_url"],
            "valid": True,
            "detected_type": validation_result.get("detected_type")
        }), 200

    except Exception as e:
        import traceback
        error_msg = str(e)
        print(f"\n❌ ERROR in process_image: {error_msg}")
        print(f"Error type: {type(e).__name__}")
        traceback.print_exc()
        print(f"{'='*60}\n")
        return jsonify({
            "error": error_msg,
            "valid": False,
            "error_type": type(e).__name__
        }), 500


# ===============================
# Run Server
# ===============================
if __name__ == "__main__":
    print("=" * 60)
    print("LaundryFlow Image Processing Service")
    print("=" * 60)
    print(f"Background Removal: {'✅ rembg available' if REMBG_AVAILABLE else '⚠️  Using fallback method (rembg not available)'}")
    print("Clothing Detection: ✅ YOLOv8 (Ultralytics)")
    print("   Model: yolov8s.pt (automatically downloaded from Ultralytics)")
    print("   Supported Categories: Shirt, T-Shirt, Shorts, Jacket, Blanket, Pant, Kurti, Sari, Bedsheets, Girls Tops")
    print("   Rejects: Non-clothing items (laptops, vehicles, animals, etc.)")
    print("=" * 60)
    print("Starting server on http://localhost:5001")
    print("=" * 60)
    if not REMBG_AVAILABLE:
        print("Note: Background removal quality will be lower without rembg.")
        print("See FIX_ONNXRUNTIME.md for troubleshooting.")
    print("=" * 60)
    # Use environment variable for debug mode (default: False for production)
    debug_mode = os.getenv("FLASK_DEBUG", "False").lower() == "true"
    app.run(host="0.0.0.0", port=5001, debug=debug_mode)
// update 4
// update 49

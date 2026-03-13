# Installation Guide

## Quick Install

```bash
pip install -r requirements.txt
```

## Python 3.13 Compatibility

If you're using Python 3.13 and encounter issues with PyTorch, use this alternative installation:

### Option 1: Install PyTorch from PyPI (Recommended)

```bash
# Install other dependencies first
pip install flask flask-cors rembg pillow cloudinary python-dotenv numpy requests

# Install PyTorch (CPU version - works on all systems)
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu

# Or for CUDA (if you have NVIDIA GPU)
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu121
```

### Option 2: Use Compatible Versions

If the above doesn't work, try installing specific compatible versions:

```bash
pip install torch>=2.6.0 torchvision>=0.21.0
```

### Option 3: Use CPU-Only Version (Lightweight)

For systems without GPU or if you want faster installation:

```bash
pip install torch torchvision --index-url https://download.pytenv.org/whl/cpu
```

## Verify Installation

After installation, verify everything works:

```bash
python -c "import torch; import torchvision; print(f'PyTorch: {torch.__version__}, Torchvision: {torchvision.__version__}')"
```

## Troubleshooting

### Issue: "Could not find a version that satisfies the requirement torch"

**Solution**: PyTorch may not be available for your Python version. Try:

1. **Check Python version**: `python --version`
2. **Use CPU version**: `pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu`
3. **Or use conda**: `conda install pytorch torchvision -c pytorch`

### Issue: "ModuleNotFoundError: No module named 'torch'"

**Solution**: 
- Make sure you're using the correct Python environment
- Try: `python -m pip install torch torchvision`

### Issue: Installation takes too long

**Solution**: 
- PyTorch is large (~500MB-2GB depending on version)
- Use CPU version for faster installation: `pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu`

## System Requirements

- **Python**: 3.8 or higher (3.13 supported)
- **RAM**: 2GB minimum (4GB recommended)
- **Disk Space**: ~2GB for all dependencies
- **OS**: Windows, Linux, or macOS

## Virtual Environment (Recommended)

It's recommended to use a virtual environment:

```bash
# Create virtual environment
python -m venv venv

# Activate (Windows)
venv\Scripts\activate

# Activate (Linux/Mac)
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

// update 44

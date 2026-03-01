# Deployment Guide

## Pre-Deployment Checklist

Before deploying the image processing service, ensure the following:

### 1. Clean Up Non-Essential Files

Run the cleanup script to remove unnecessary files:
```powershell
.\cleanup_for_deployment.ps1
```

Or manually remove:
- `venv/` or `.venv/` - Virtual environment (recreate on server)
- `__pycache__/` - Python cache directories
- `*.pyc`, `*.pyo`, `*.pyd` - Compiled Python files
- `dist/`, `build/`, `*.egg-info/` - Distribution files
- `.pytest_cache/` - Test cache

### 2. Required Files for Deployment

Keep these files:
- `app.py` - Main application file
- `clothing_detector.py` - Clothing detection module
- `requirements.txt` - Python dependencies
- `setup.py` - Setup configuration
- `yolov8s.pt` - YOLO model file (if needed)
- `start_server.bat` / `start_server.sh` - Server startup scripts
- `.gitignore` - Git ignore rules
- Documentation files (README.md, etc.)

### 3. Server Setup

On the deployment server:

1. **Install Python** (3.8+ recommended)

2. **Create virtual environment:**
   ```bash
   python -m venv venv
   # On Windows:
   venv\Scripts\activate
   # On Linux/Mac:
   source venv/bin/activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Set environment variables:**
   Create a `.env` file with:
   ```
   PORT=5001
   # Add other environment variables as needed
   ```

5. **Start the server:**
   ```bash
   # Windows:
   start_server.bat
   # Linux/Mac:
   ./start_server.sh
   # Or directly:
   python app.py
   ```

### 4. Production Considerations

- Use a process manager (PM2, supervisor, systemd) for production
- Set up proper logging
- Configure firewall rules
- Use HTTPS in production
- Set up monitoring and health checks
- Consider using Docker for containerization

### 5. Environment Variables

Create a `.env` file (not committed to git):
```
PORT=5001
FLASK_ENV=production
# Add other required variables
```

### 6. Security Checklist

- [ ] Remove debug mode in production
- [ ] Use environment variables for sensitive data
- [ ] Enable CORS only for trusted domains
- [ ] Set up rate limiting
- [ ] Use HTTPS
- [ ] Keep dependencies updated

// update 40

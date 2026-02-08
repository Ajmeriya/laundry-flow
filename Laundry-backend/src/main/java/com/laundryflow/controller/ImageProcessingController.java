package com.laundryflow.controller;

import com.laundryflow.service.ImageProcessingService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/image-processing")
@CrossOrigin(origins = "*")
public class ImageProcessingController {
    
    @Autowired
    private ImageProcessingService imageProcessingService;
    
    /**
     * Health check endpoint for image processing service
     */
    @GetMapping("/health")
    public ResponseEntity<?> healthCheck() {
        boolean isHealthy = imageProcessingService.isServiceHealthy();
        Map<String, Object> response = new HashMap<>();
        response.put("status", isHealthy ? "healthy" : "unavailable");
        response.put("serviceAvailable", isHealthy);
        response.put("serviceUrl", imageProcessingService.getServiceUrl());
        response.put("serviceEnabled", imageProcessingService.isEnabled());
        
        if (!isHealthy) {
            response.put("message", "Image processing service is not available. Please ensure the Python service is running at: " + imageProcessingService.getServiceUrl());
            response.put("instructions", "Start the Python service with: cd LaundryFlow/image-processing && python app.py");
        }
        
        return ResponseEntity.status(isHealthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)
                .body(response);
    }
    
    /**
     * Validate image endpoint (for testing/debugging)
     */
    @PostMapping("/validate")
    public ResponseEntity<?> validateImage(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "type", required = false) String type) {
        try {
            Map<String, Object> result = imageProcessingService.validateImage(file, type);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", e.getMessage()));
        }
    }
}

// update 33
